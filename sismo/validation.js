/* Shared by the viewer and the local input validation checks. */
(function(root){
  function validateResult(data){
    if(data?.type!=="FeatureCollection"||!Array.isArray(data.features)||!data.features.length) throw Error("Se requiere una FeatureCollection con entidades; la estructura vacía es solo una plantilla.");
    if(data.features.length>50000) throw Error("Límite del visor: 50.000 entidades por archivo.");
    const s=data.scenario;
    if(!s||["id","title","source","method"].some(k=>typeof s[k]!=="string"||!s[k].trim()||s[k].length>1000)) throw Error("Completa scenario: id, title, source y method (textos de hasta 1.000 caracteres).");
    if(!((s.measure==="PGA"&&s.unit==="g")||(s.measure==="MMI"&&s.unit==="MMI"))) throw Error("Medidas admitidas: PGA con unit g, o MMI con unit MMI.");
    if(data.crs) throw Error("Exporta a GeoJSON WGS84 (longitud, latitud), sin miembro crs.");
    let family=null,min=Infinity,max=-Infinity;
    function position(p){if(!Array.isArray(p)||p.length<2||!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>90) throw Error("Coordenadas inválidas: usa longitud y latitud WGS84.");}
    function ring(r){if(!Array.isArray(r)||r.length<4) throw Error("Polígono sin anillo válido.");r.forEach(position);if(r[0][0]!==r.at(-1)[0]||r[0][1]!==r.at(-1)[1]) throw Error("Los anillos del polígono deben estar cerrados.");}
    function polygon(p){if(!Array.isArray(p)||!p.length) throw Error("Polígono vacío.");p.forEach(ring);}
    for(const f of data.features){
      if(f.type!=="Feature") throw Error("Cada elemento debe ser Feature.");
      const g=f.geometry,v=f.properties?.value;
      if(!g||!["Point","Polygon","MultiPolygon"].includes(g.type)) throw Error("Usa puntos o polígonos; no se admiten geometrías vacías.");
      const next=g.type==="Point"?"point":"polygon";if(family&&next!==family) throw Error("Carga puntos y polígonos en archivos separados.");family=next;
      if(g.type==="Point") position(g.coordinates);else if(g.type==="Polygon") polygon(g.coordinates);else {if(!g.coordinates?.length) throw Error("MultiPolygon vacío.");g.coordinates.forEach(polygon);}
      if(!Number.isFinite(v)||v<0||(s.measure==="MMI"&&(v<1||v>12))) throw Error("properties.value debe ser numérico: PGA ≥ 0 g o MMI entre 1 y 12.");
      min=Math.min(min,v);max=Math.max(max,v);
    }
    return {scenario:s,min,max,count:data.features.length,family};
  }
  root.validateResult=validateResult;
  if(typeof module!=="undefined") module.exports={validateResult};
})(globalThis);
