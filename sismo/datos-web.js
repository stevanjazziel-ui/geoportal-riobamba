const root = 'https://raw.githubusercontent.com/stevanjazziel-ui/geoportal-riobamba/e8055213a4d078f85c35556b22bb683232bb6101/';
export function dataUrl(path) {
 const parts = path.split('/');
 return root + parts.map(encodeURIComponent).join('/');
}
export async function dataResponse(path, options) {
 const profiles=['area3d/movimiento.json','area3d/danos/resultados.json','zonificacion/integracion.json','zonificacion/lesiones-espaciales.json'];
 if(profiles.includes(path)||/^zonificacion\/(?:dinamica\/)?(?:bajo|medio|fuerte|historico)-(?:atlas\.bin|respuestas\.bin|suelo\.json)$/.test(path)){
  const packed=await fetch(new URL('./mw65-72-80/'+path+'.gz?v=hist1797a',import.meta.url),options);
  if(!packed.ok)throw Error('Falta el resultado sísmico '+path);
  const bytes=new Uint8Array(await packed.arrayBuffer());
  const stream=new Blob([bytes]).stream();
  return new Response(bytes[0]===31&&bytes[1]===139?stream.pipeThrough(new DecompressionStream('gzip')):stream);
 }
 if(/^piloto3d\/(?:bajo|medio|fuerte|historico|manifest)\.json$/.test(path))return fetch(new URL('./'+path+'?v=hist1797a',import.meta.url),options);
 const response = await fetch(dataUrl(path),options);
 if (!response.ok) throw Error('No se pudo cargar ' + path + ' (' + response.status + ').');
 return response;
}
