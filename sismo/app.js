const $=id=>document.getElementById(id);
let view,scene,GeoJSONLayer,resultLayer,resultURL,resultData,resultInfo,initialCamera,loadingResult=false;
const ITEM='1d170e8adbba4e40896a916f2940be42';
let scenarioManifest=null,selectedPreset=null;
window.temporalPlayback.connect({getLayer:()=>resultLayer,getOpacity:()=>Number($('opacity').value)/100});
window.meshQuakeVisual.connect({getScene:()=>scene,getView:()=>view,getResult:()=>resultLayer});
function download(name,data){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function loadError(message){$('load-status').textContent=message;$('fallback').hidden=false;document.querySelector('.loader').style.display='none';$('scene-status').textContent='Escena no disponible';}
const template={type:'FeatureCollection',scenario:{id:'',title:'',source:'',method:'',measure:'PGA',unit:'g'},features:[]};
$('template').onclick=()=>download('estructura-resultado-sismico.json',template);
$('export').onclick=()=>download('riobamba-sesion.json',{created_at:new Date().toISOString(),scene_item:ITEM,source:'GADM Riobamba · Piloto Gemelo Digital',dynamic_wave_simulation_executed:false,precomputed_gmpe_available:Boolean(scenarioManifest),selected_project_scenario:selectedPreset,temporal_reference:window.temporalPlayback.snapshot(),scientific_approval:false,scenario:resultInfo?.scenario??null,result_count:resultInfo?.count??null,camera:view?.camera?.toJSON()??null,layers:scene?.layers.map(l=>({title:l.title,visible:l.visible,load_status:l.loadStatus})).toArray()??[],limitations:['Cobertura parcial del piloto municipal','Los campos GMPE precalculados usan una fuente hipotética y Vs30 espacial estimado; las zonas indeterminadas usan una referencia D250 explícita','No se calculan daños ni colapsos','La carga de un archivo no acredita validación científica']});
function clearResult(){window.temporalPlayback.clear();view?.closePopup();if(resultLayer)scene.remove(resultLayer);resultLayer?.destroy();if(resultURL)URL.revokeObjectURL(resultURL);resultLayer=null;resultURL=null;resultInfo=null;resultData=null;selectedPreset=null;$('map-model-info').textContent='';document.querySelectorAll('.scenario-button').forEach(b=>b.setAttribute('aria-pressed','false'));$('result-controls').hidden=true;$('scenario-summary').replaceChildren();const strong=document.createElement('strong');strong.textContent='Selecciona un escenario';const p=document.createElement('p');p.textContent='Cuatro escenarios de sacudida sobre suelo estimado; sin estimación de daño individual.';$('scenario-summary').append(strong,p);$('import-status').textContent='';$('import-file').value='';}
$('clear-result').onclick=clearResult;
$('result-visible').onchange=e=>{if(resultLayer)resultLayer.visible=e.target.checked;};
$('opacity').oninput=e=>{if(resultLayer)resultLayer.opacity=Number(e.target.value)/100;};
$('fit-result').onclick=()=>{if(resultLayer?.fullExtent)view.goTo(resultLayer.fullExtent.expand(1.3)).catch(()=>{});};
$('import-file').onchange=async e=>{
  const f=e.target.files[0];if(!f||loadingResult)return;
  if(!view||!GeoJSONLayer){$('import-status').textContent='Espera a que la escena esté disponible.';e.target.value='';return;}
  try{if(f.size>25*1024*1024)throw Error('Límite por archivo: 25 MB.');await loadResult(JSON.parse(await f.text()));}
  catch(err){$('import-status').textContent='No se cargó el archivo: '+err.message;}
  finally{e.target.value='';}
};
async function loadResult(data,fixedScale=null){
  if(loadingResult)throw Error('Espera a que termine la carga actual.');
  loadingResult=true;let url,layer;
  try{
    const info=validateResult(data);
    // Only pass geometry and the validated measurement to the map popup.
    const sanitized={type:'FeatureCollection',features:data.features.map((feature,i)=>({type:'Feature',geometry:feature.geometry,properties:{oid:i+1,cell_id:feature.properties.cell_id??i,value:feature.properties.value,...(fixedScale?{pga_minus_sigma:feature.properties.pga_minus_sigma,pga_plus_sigma:feature.properties.pga_plus_sigma,sa_0_3_g:feature.properties.sa_0_3_g,sa_1_0_g:feature.properties.sa_1_0_g,rjb_km:feature.properties.rjb_km,vs30_modelo:feature.properties.vs30_modelo,perfil_suelo:feature.properties.perfil_suelo,base_vs30:feature.properties.base_vs30}:{})}}))};
    url=URL.createObjectURL(new Blob([JSON.stringify(sanitized)],{type:'application/geo+json'}));
    const symbol=info.family==='point'?{type:'simple-marker',size:9,color:'#53bbae',outline:{color:'#effffb',width:0.5}}:{type:'simple-fill',color:'#53bbae',outline:{color:[255,255,255,0.2],width:0.3}};
    const renderer={type:'simple',symbol};
    if(fixedScale)renderer.visualVariables=[{type:'color',field:'value',stops:[{value:0,color:'#d8efea'},{value:.1,color:'#58b7a7'},{value:.25,color:'#ddc571'},{value:.5,color:'#e5885d'},{value:1,color:'#b74e58'}]}];
    else if(info.min!==info.max)renderer.visualVariables=[{type:'color',field:'value',stops:[{value:info.min,color:'#cfede9'},{value:(info.min+info.max)/2,color:'#53bbae'},{value:info.max,color:'#874944'}]}];
    const fieldInfos=[{fieldName:'value',label:info.scenario.measure+' mediana ('+info.scenario.unit+')',format:{places:4,digitSeparator:true}}];
    if(fixedScale)for(const [fieldName,label] of [['pga_minus_sigma','PGA −1σ (g), variabilidad del modelo'],['pga_plus_sigma','PGA +1σ (g), variabilidad del modelo'],['sa_0_3_g','SA 0,3 s (g), amortiguamiento 5 %'],['sa_1_0_g','SA 1,0 s (g), amortiguamiento 5 %'],['rjb_km','Distancia Joyner-Boore (km)']])fieldInfos.push({fieldName,label,format:{places:4,digitSeparator:true}});
    if(fixedScale)fieldInfos.push({fieldName:"vs30_modelo",label:"Vs30 de cálculo (m/s)"},{fieldName:"perfil_suelo",label:"Perfil estimado"},{fieldName:"base_vs30",label:"Base de la estimación"});
    layer=new GeoJSONLayer({url,title:fixedScale?'PGA · '+info.scenario.title:'Resultado sísmico importado',renderer,opacity:.65,elevationInfo:{mode:'on-the-ground'},popupTemplate:{title:'Resultado de sacudida · sin daños',content:[{type:'fields',fieldInfos}]}});
    await layer.load();scene.add(layer);try{await view.whenLayerView(layer);}catch(err){scene.remove(layer);throw err;}
    clearResult();resultLayer=layer;resultURL=url;resultData=data;resultInfo=info;layer=null;url=null;
    const title=document.createElement('strong');title.textContent=info.scenario.title;const p=document.createElement('p');p.textContent=info.count.toLocaleString('es-EC')+' entidades · '+info.scenario.measure+' ('+info.scenario.unit+')';const source=document.createElement('p');source.textContent='Fuente declarada: '+info.scenario.source;const method=document.createElement('p');method.textContent='Método declarado: '+info.scenario.method;$('scenario-summary').replaceChildren(title,p,source,method);
    $('result-controls').hidden=false;$('result-visible').checked=true;$('opacity').value=65;
    $('legend').replaceChildren();const caption=document.createElement('div');caption.textContent=(fixedScale?'Escala común de PGA · ':'Rango del archivo · ')+info.scenario.unit;const gradient=document.createElement('div');gradient.className='gradient';if(fixedScale)gradient.style.background='linear-gradient(90deg,#d8efea,#58b7a7 10%,#ddc571 25%,#e5885d 50%,#b74e58)';else if(info.min===info.max)gradient.style.background='#53bbae';const values=document.createElement('div');values.className='legend-values';for(const v of fixedScale?[0,.25,.5,1]:[info.min,info.max]){const s=document.createElement('span');s.textContent=v.toLocaleString('es-EC',{maximumFractionDigits:5});values.append(s);}$('legend').append(caption,gradient,values);
    $('import-status').textContent=fixedScale?'Hipótesis con suelo espacial estimado. Fuente ficticia y zonificación preliminar; este mapa muestra PGA.':'Archivo cargado. Fuente y método declarados por su autor; sin validación científica automática.';
  }catch(err){layer?.destroy();if(url)URL.revokeObjectURL(url);throw err;}
  finally{loadingResult=false;}
}
async function loadScenarioLibrary(){
  try{
    const response=await fetch('simulacion/urbano/manifest.json?v=hist1797a');if(!response.ok)throw Error('Los escenarios todavía no están calculados.');
    scenarioManifest=await response.json();if(scenarioManifest.state!=='complete_exploratory')throw Error('Los escenarios no están completos.');
    $('presets').replaceChildren();$('map-presets').replaceChildren();
    for(const s of scenarioManifest.scenarios){
      const button=document.createElement('button');button.className='scenario-button';button.dataset.scenario=s.id;button.setAttribute('aria-pressed','false');
      const label=document.createElement('strong');label.textContent=s.label;const mag=document.createElement('span');mag.textContent='Mw '+s.magnitude_mw.toLocaleString('es-EC',{minimumFractionDigits:1});button.append(label,mag);
      button.onclick=async()=>{if(loadingResult)return;document.querySelectorAll('.scenario-button').forEach(b=>b.disabled=true);try{const r=await fetch(s.file+'?v=hist1797a');if(!r.ok)throw Error('No se encontró el resultado.');const data=await r.json();await loadResult(data,scenarioManifest.legend);selectedPreset=s.id;window.temporalPlayback.setScenario(data);document.querySelectorAll('.scenario-button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scenario===s.id)));$('map-model-info').textContent=s.label+' · PGA '+s.pga_min_g.toFixed(3)+'–'+s.pga_max_g.toFixed(3)+' g · suelo espacial estimado';}catch(err){$('import-status').textContent=err.message;}finally{document.querySelectorAll('.scenario-button').forEach(b=>b.disabled=false);}};
      $('presets').append(button);
      const mapButton=button.cloneNode(true);mapButton.onclick=button.onclick;$('map-presets').append(mapButton);
    }
    $('scenario-comparison').replaceChildren();
    const caption=document.createElement('p');caption.className='small';caption.textContent='PGA mínima–máxima por escenario (g):';$('scenario-comparison').append(caption);
    for(const s of scenarioManifest.scenarios){const line=document.createElement('p');line.className='scenario-range';line.textContent=s.label+': '+s.pga_min_g.toFixed(3)+' – '+s.pga_max_g.toFixed(3);$('scenario-comparison').append(line);}
    $('scenario-download').onclick=()=>{if(resultData)download('riobamba-'+resultData.scenario.id+'.geojson',resultData);};
    document.querySelector('.notice p').textContent='Área urbana PUGS · Los colores muestran la aceleración máxima estimada del suelo. Haz clic en una celda para consultar su PGA y el suelo usado.';
    await $('presets').querySelector('[data-scenario="medio"]').onclick();
    if(resultLayer?.fullExtent) await view.goTo(resultLayer.fullExtent.expand(1.16),{animate:false}).catch(()=>{});
  }catch(err){$('presets').textContent=err.message;}
}
const sdk=document.createElement('script');sdk.src='https://js.arcgis.com/4.34/';sdk.onerror=()=>loadError('No se pudo descargar ArcGIS. Comprueba tu conexión y recarga la página.');document.head.append(sdk);
sdk.onload=()=>require(['esri/WebScene','esri/views/SceneView','esri/layers/GeoJSONLayer','esri/layers/FeatureLayer','esri/Graphic','esri/layers/support/Field','esri/renderers/support/jsonUtils','esri/PopupTemplate','esri/core/reactiveUtils'],async(WebScene,SceneView,GJL,FeatureLayer,Graphic,Field,rendererJSON,PopupTemplate,reactiveUtils)=>{
  GeoJSONLayer=GJL;
  try{
    $('load-status').textContent='Abriendo la escena pública de Riobamba…';
    scene=new WebScene({portalItem:{id:ITEM}});
    try{await scene.load();}catch(error){
      scene=new WebScene({basemap:'satellite',ground:'world-elevation'});
      await scene.load();
    }
    view=new SceneView({container:'view',map:scene,qualityProfile:'medium',popup:{dockEnabled:true,dockOptions:{position:'bottom-right',breakpoint:false}},ui:{components:['zoom','compass','navigation-toggle','attribution']}});
    await view.when();if(!scene.layers.length)await view.goTo({center:[-78.6495,-1.6696],zoom:14,tilt:35},{animate:false});initialCamera=view.camera.clone();$('home').disabled=false;$('top').disabled=false;
    view.on('drag',event=>{if(event.action==='start'&&window.meshQuakeVisual.saved)window.temporalPlayback.reset();});
    view.on('mouse-wheel',()=>{if(window.meshQuakeVisual.saved)window.temporalPlayback.reset();});
    reactiveUtils.watch(()=>view.popup?.visible,visible=>{for(const id of ['map-presets','map-model-info','temporal-map-bar'])$(id).style.display=visible?'none':'';});
    reactiveUtils.watch(()=>view.popup?.selectedFeature,feature=>{if(feature?.layer===resultLayer&&selectedPreset&&Number.isFinite(feature.attributes?.value))window.temporalPlayback.setReference({cell_id:feature.attributes.cell_id,peak_g:feature.attributes.value,basis:'Celda seleccionada en el mapa'});});
    $('home').onclick=()=>view.goTo(initialCamera).catch(()=>{});$('top').onclick=()=>{const c=view.camera.clone();c.tilt=0;view.goTo(c).catch(()=>{});};
    $('layers').replaceChildren();let failures=0;
    const pending=scene.layers.map(l=>{
      const row=document.createElement('label');row.className='layer';const input=document.createElement('input');input.type='checkbox';input.dataset.layerId=l.id;input.checked=l.visible;input.onchange=()=>l.visible=input.checked;
      const text=document.createElement('span');text.textContent=l.type==='integrated-mesh'?'Malla 3D · Plataforma K':l.title;const status=document.createElement('small');status.textContent='Conectando…';text.append(status);row.append(input,text);$('layers').append(row);
      return l.load().then(async()=>{status.textContent=l.type==='integrated-mesh'?'Malla municipal en línea':'Capa pública';}).catch(()=>{failures++;status.textContent='Capa no disponible';status.className='layer-error';});
    }).toArray();
    scene.presentation?.slides.forEach((slide,i)=>{const o=document.createElement('option');o.value=i;o.textContent=slide.title?.text?.trim()||'Vista municipal '+(i+1);$('slides').append(o);});
    $('slides').disabled=!scene.presentation?.slides.length;$('slides').onchange=e=>{if(e.target.value!=='')scene.presentation.slides.getItemAt(Number(e.target.value)).applyTo(view).catch(()=>{});};
    $('loading').hidden=true;$('scene-status').textContent='Escena conectada · comprobando capas';
    await Promise.race([Promise.all(pending),new Promise(resolve=>setTimeout(resolve,3000))]);$('scene-status').textContent=failures?'Escena municipal · '+failures+' capa(s) no disponible(s)':'Riobamba · Cartografía en línea';
    await loadScenarioLibrary();
  }catch(err){console.error(err);loadError('No se pudo abrir la escena: '+err.message);}
});
setTimeout(()=>{if(!$('loading').hidden){$('fallback').hidden=false;$('load-status').textContent+=' La conexión está tardando; puedes abrir la escena de origen.';}},30000);
