/* Camera shake around the existing mesh, with exact restoration of the view.
 * This presentation effect never changes vertices or computes ground/building displacement.
 */
class MeshQuakeVisual{
  constructor(){this.getScene=()=>null;this.getView=()=>null;this.getResult=()=>null;this.saved=null;this.mesh=null;this.lastOffset=null;}
  connect(options){this.getScene=options.getScene;this.getView=options.getView;this.getResult=options.getResult;}
  start(){
    if(this.saved)return true;
    const scene=this.getScene(),view=this.getView(),mesh=scene?.layers.find(l=>l.type==='integrated-mesh');if(!mesh||!view)return false;
    const layers=scene.layers.toArray().filter(l=>l!==mesh).map(layer=>({layer,visible:layer.visible}));
    this.saved={camera:view.camera.clone(),meshVisible:mesh.visible,layers};this.mesh=mesh;
    // Present the photographic city while keeping the analytical layers available on reset.
    for(const item of layers)item.layer.visible=false;
    mesh.visible=true;
    document.querySelectorAll('#layers input').forEach(input=>{input.disabled=true;const layer=scene.layers.find(l=>l.id===input.dataset.layerId);if(layer)input.checked=layer.visible;});
    for(const id of ['result-visible','opacity'])document.getElementById(id).disabled=true;
    document.getElementById('result-visible').checked=false;
    document.getElementById('motion3d-badge').hidden=false;
    return true;
  }
  update(accelerationG,amplification){
    if(!this.start())return;
    // An exaggerated camera offset driven by the reference acceleration, not integrated displacement.
    const offset=Math.max(-40,Math.min(40,accelerationG/.46*15*amplification));
    if(this.lastOffset===null||Math.abs(offset-this.lastOffset)>.005){
      const camera=this.saved.camera.clone(),position=camera.position.clone(),angle=this.saved.camera.heading*Math.PI/180;
      const east=offset*Math.cos(angle),north=-offset*Math.sin(angle),lat=Number.isFinite(position.latitude)?position.latitude:-1.67;
      if(position.spatialReference.isGeographic){position.x+=east/(111320*Math.cos(lat*Math.PI/180));position.y+=north/110574;}
      else if(position.spatialReference.isWebMercator){position.x+=east/Math.cos(lat*Math.PI/180);position.y+=north/Math.cos(lat*Math.PI/180);}
      else{position.x+=east;position.y+=north;}
      position.z+=offset*.2;camera.position=position;camera.heading=this.saved.camera.heading+offset*.025;camera.tilt=this.saved.camera.tilt+offset*.01;
      this.getView().camera=camera;this.lastOffset=offset;
    }
  }
  restore(){
    if(!this.saved)return;
    this.getView().camera=this.saved.camera;this.mesh.visible=this.saved.meshVisible;
    for(const item of this.saved.layers)if(!item.layer.destroyed)item.layer.visible=item.visible;
    const scene=this.getScene();document.querySelectorAll('#layers input').forEach(input=>{input.disabled=false;const layer=scene.layers.find(l=>l.id===input.dataset.layerId);if(layer)input.checked=layer.visible;});
    for(const id of ['result-visible','opacity'])document.getElementById(id).disabled=false;
    const result=this.getResult();if(result)document.getElementById('result-visible').checked=result.visible;
    document.getElementById('motion3d-badge').hidden=true;
    this.saved=null;this.mesh=null;this.lastOffset=null;
  }
  snapshot(){return{enabled:document.getElementById('motion3d-enabled').checked,active:Boolean(this.saved),kind:'illustrative_exaggerated_camera_shake',mesh_vertices_changed:false,amplification:Number(document.getElementById('motion3d-amplification').value),physical_displacement_computed:false,independent_building_response:false};}
}
window.meshQuakeVisual=new MeshQuakeVisual();
