(function(root){
  function validateRecord(r){
    if(r?.schema!=='riobamba.reference-accelerogram/v1'||!Number.isFinite(r.dt_s)||r.dt_s<=0||!Number.isInteger(r.samples)||r.samples<2||r.samples>500000)throw Error('Registro temporal inválido.');
    for(const key of ['acceleration_normalized','visual_envelope'])if(!Array.isArray(r[key])||r[key].length!==r.samples||!r[key].every(Number.isFinite))throw Error('Muestras temporales incompletas o no numéricas.');
    if(Math.abs(r.duration_s-(r.samples-1)*r.dt_s)>1e-6)throw Error('Duración y muestreo incompatibles.');
    if(Math.abs(r.acceleration_normalized.reduce((m,v)=>Math.max(m,Math.abs(v)),0)-1)>1e-6||r.visual_envelope.some(v=>v<0||v>1))throw Error('Normalización temporal inválida.');
    return r;
  }
  function sampleAt(r,time,peak){
    if(!Number.isFinite(peak)||peak<0||!Number.isFinite(time))throw Error('Tiempo o PGA de referencia inválidos.');
    const t=Math.max(0,Math.min(r.duration_s,time)),i=Math.min(r.samples-2,Math.floor(t/r.dt_s)),f=(t-i*r.dt_s)/r.dt_s;
    return {time_s:t,acceleration_g:(r.acceleration_normalized[i]*(1-f)+r.acceleration_normalized[i+1]*f)*peak,envelope:r.visual_envelope[i]*(1-f)+r.visual_envelope[i+1]*f};
  }
  function advance(time,elapsed,speed,duration){if(![time,elapsed,speed,duration].every(Number.isFinite)||elapsed<0||speed<=0||duration<=0)throw Error('Reloj inválido.');return Math.min(duration,Math.max(0,time+elapsed*speed));}
  const api={validateRecord,sampleAt,advance};root.TemporalCore=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
