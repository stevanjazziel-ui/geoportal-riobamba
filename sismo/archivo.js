export function conectar(start){
 const dlg=document.getElementById('pack');
 dlg.oncancel=e=>e.preventDefault();
 dlg.showModal();
 document.getElementById('pack-file').onchange=async e=>{
  try{
   const f=e.target.files[0];if(!f)return;
   if(await f.slice(-4).text()!=='RBA1')throw Error('Selecciona Riobamba-3D.rba.');
   const size=new DataView(await f.slice(-8,-4).arrayBuffer()).getUint32(0,true);
   if(size>8e6||size>f.size-8)throw Error('Archivo incompleto.');
   const index=JSON.parse(await f.slice(f.size-8-size,f.size-8).text());
   const part=(name,type='application/octet-stream')=>{
    const entry=index[name];if(!entry)throw Error('Falta '+name);
    return f.slice(entry[0],entry[0]+entry[1],type);
   };
   await start(part,index);dlg.close();
  }catch(err){document.getElementById('pack-error').textContent=err.message;}
 };
}
