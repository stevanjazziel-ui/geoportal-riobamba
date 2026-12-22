class ReferencePlayback{
  constructor(){
    this.record=null;this.context=null;this.reference=null;this.time=0;this.speed=1;this.playing=false;this.visualActive=false;this.raf=null;this.lastFrame=0;this.lastPaint=0;this.getLayer=()=>null;this.getOpacity=()=>.65;
    this.bind();this.ready=this.load();
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.pause();});
  }
  el(id){return document.getElementById(id);}
  connect(options){this.getLayer=options.getLayer;this.getOpacity=options.getOpacity;}
  bind(){
    for(const id of ['temporal-play','temporal-map-play'])this.el(id).onclick=()=>this.playing?this.pause():this.play();
    for(const id of ['temporal-reset','temporal-map-reset'])this.el(id).onclick=()=>this.reset();
    this.el('temporal-speed').onchange=e=>{this.speed=Number(e.target.value);};
    for(const id of ['temporal-time','temporal-map-time'])this.el(id).oninput=e=>{this.pause();this.time=Number(e.target.value);this.visualActive=true;this.render();};
    this.el('temporal-follow').onchange=()=>this.render();
    this.el('motion3d-enabled').onchange=()=>this.render();
    this.el('motion3d-amplification').onchange=()=>this.render();
    this.el('temporal-download').onclick=()=>this.export();
    new ResizeObserver(()=>this.render()).observe(this.el('temporal-plot'));
  }
  async load(){
    try{const response=await fetch('temporal/registro.json');if(!response.ok)throw Error('No se encontró el registro de referencia.');this.record=TemporalCore.validateRecord(await response.json());
      this.el('temporal-source').textContent=this.record.source.title+' · '+this.record.duration_s.toFixed(2)+' s · registro externo, no de Riobamba.';
      for(const id of ['temporal-time','temporal-map-time']){this.el(id).max=this.record.duration_s;this.el(id).step=this.record.dt_s;}
      this.syncReady();this.render();
    }catch(err){this.el('temporal-status').textContent='Reproducción no disponible: '+err.message;}
  }
  syncReady(){const ready=Boolean(this.record&&this.reference);for(const id of ['temporal-play','temporal-map-play','temporal-reset','temporal-map-reset','temporal-time','temporal-map-time','temporal-download','temporal-speed'])this.el(id).disabled=!ready;this.el('temporal-map-bar').hidden=!ready;this.el('temporal-status').textContent=ready?'Demostración lista · no simula la propagación del sismo.':'Selecciona uno de los cuatro escenarios para activar la referencia temporal.';}
  setScenario(data){
    this.clear();this.context={id:data.scenario.id,title:data.scenario.title,method:data.scenario.method,hypothetical:true};
    const index=Math.floor(data.features.length/2),f=data.features[index];
    this.setReference({cell_id:f.properties.cell_id??index,peak_g:f.properties.value,basis:'Celda central del dominio de muestreo'});
  }
  setReference(ref){if(!this.context||!Number.isFinite(ref.peak_g)||ref.peak_g<=0)return;this.pause();this.time=0;this.visualActive=false;this.reference={...ref};this.el('temporal-reference').textContent=(ref.cell_id!==undefined?'Celda '+ref.cell_id:'Punto seleccionado')+' · PGA objetivo '+ref.peak_g.toFixed(4)+' g · suelo estimado.';this.syncReady();this.render();}
  clear(){this.pause();window.meshQuakeVisual.restore();this.restoreOpacity();this.context=null;this.reference=null;this.time=0;this.visualActive=false;this.el('temporal-reference').textContent='Sin celda de referencia.';this.syncReady();this.render();}
  restoreOpacity(){const layer=this.getLayer();if(layer)layer.opacity=this.getOpacity();}
  play(){if(!this.record||!this.reference)return;if(this.time>=this.record.duration_s)this.time=0;this.playing=true;this.visualActive=true;this.lastFrame=performance.now();this.lastPaint=0;this.render();this.el('temporal-status').textContent='Reproduciendo registro externo escalado · sin desplazamientos calculados.';this.raf=requestAnimationFrame(t=>this.tick(t));}
  tick(now){if(!this.playing)return;now=performance.now();this.time=TemporalCore.advance(this.time,Math.max(0,(now-this.lastFrame)/1000),this.speed,this.record.duration_s);this.lastFrame=now;if(now-this.lastPaint>=50){this.render();this.lastPaint=now;}if(this.time>=this.record.duration_s){this.pause();this.el('temporal-status').textContent='Registro finalizado. Reiniciar restaura el mapa de máximos.';return;}this.raf=requestAnimationFrame(t=>this.tick(t));}
  pause(){const wasPlaying=this.playing;this.playing=false;if(this.raf!==null)cancelAnimationFrame(this.raf);this.raf=null;this.render();if(wasPlaying)this.el('temporal-status').textContent='Pausado · referencia temporal, sin desplazamientos calculados.';}
  reset(){this.pause();window.meshQuakeVisual.restore();this.time=0;this.visualActive=false;this.restoreOpacity();this.render();this.el('temporal-status').textContent='Detenido · posición original de la ciudad y mapa de máximos restaurados.';}
  render(){
    const ready=this.record&&this.reference,sample=ready?TemporalCore.sampleAt(this.record,this.time,this.reference.peak_g):{time_s:0,acceleration_g:0,envelope:0};
    for(const id of ['temporal-play','temporal-map-play']){this.el(id).textContent=this.playing?'Ⅱ Pausar':'▶ Reproducir';this.el(id).setAttribute('aria-pressed',String(this.playing));}
    for(const id of ['temporal-time','temporal-map-time'])this.el(id).value=this.time;
    this.el('temporal-clock').textContent=this.time.toFixed(2)+' / '+(this.record?.duration_s??0).toFixed(2)+' s';
    this.el('temporal-value').textContent=sample.acceleration_g.toFixed(4)+' g';
    this.el('temporal-map-readout').textContent=this.time.toFixed(1)+' s · '+sample.acceleration_g.toFixed(3)+' g';
    const layer=this.getLayer();if(layer){const follow=ready&&this.visualActive&&this.el('temporal-follow').checked;layer.opacity=this.getOpacity()*(follow ? (0.35+0.65*sample.envelope) : 1);}
    const moving=ready&&this.visualActive&&this.el('motion3d-enabled').checked;
    if(moving)window.meshQuakeVisual.update(sample.acceleration_g,Number(this.el('motion3d-amplification').value));else window.meshQuakeVisual.restore();
    this.el('temporal-map-mode').textContent=moving?'Ciudad en movimiento · animación 3D ilustrativa y amplificada':this.visualActive?'Referencia temporal ilustrativa · colores = PGA máxima':'Registro externo escalado · pulsar para reproducir';
    this.draw(sample);
  }
  draw(sample){
    const canvas=this.el('temporal-plot'),width=canvas.clientWidth,height=150;if(!width)return;const ratio=window.devicePixelRatio||1;
    if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);}
    const c=canvas.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,width,height);c.fillStyle='#10212b';c.fillRect(0,0,width,height);
    const left=35,right=width-9,top=18,bottom=125,middle=(top+bottom)/2,half=(bottom-top)/2;
    c.font='10px Segoe UI';c.strokeStyle='#354751';c.fillStyle='#a4b4c0';
    for(const v of [-1,0,1]){const y=middle-v*half;c.beginPath();c.moveTo(left,y);c.lineTo(right,y);c.stroke();c.fillText(String(v)+' g',2,y+3);}
    if(!this.record||!this.reference){c.fillText('Selecciona un escenario',left,55);return;}
    c.strokeStyle='#7edac6';c.lineWidth=1;c.beginPath();
    this.record.acceleration_normalized.forEach((a,i)=>{const x=left+(right-left)*i/(this.record.samples-1),y=middle-a*this.reference.peak_g*half;if(i)c.lineTo(x,y);else c.moveTo(x,y);});c.stroke();
    const x=left+(right-left)*this.time/this.record.duration_s;c.strokeStyle='#edc18b';c.beginPath();c.moveTo(x,top);c.lineTo(x,bottom);c.stroke();c.fillStyle='#edc18b';c.beginPath();c.arc(x,middle-sample.acceleration_g*half,3,0,2*Math.PI);c.fill();
    c.fillStyle='#a4b4c0';c.fillText('0 s',left,143);c.fillText(this.record.duration_s.toFixed(2)+' s',Math.max(left,right-42),143);
  }
  export(){if(!this.record||!this.reference)return;const data={schema:'riobamba.scaled-reference/v1',kind:'demonstration_not_riobamba_ground_motion',scenario:this.context,reference:this.reference,source:this.record.source,dt_s:this.record.dt_s,duration_s:this.record.duration_s,amplitude_scale:this.reference.peak_g/this.record.source_pga_g,acceleration_g:this.record.acceleration_normalized.map(x=>x*this.reference.peak_g),limitations:this.record.limitations,scientific_approval:false};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='referencia-temporal-'+this.context.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  snapshot(){return{mode:'external_record_demonstration',scenario_id:this.context?.id??null,reference:this.reference,time_s:this.time,speed:this.speed,playing:this.playing,source_sha256:this.record?.source.sha256??null,visual3d:window.meshQuakeVisual.snapshot(),displacement_computed:false,propagation_computed:false};}
}
window.temporalPlayback=new ReferencePlayback();
