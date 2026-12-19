// Restore photographic texture detail without synthesizing new facade content.
self.onmessage=async event=>{
 const {id,blob}=event.data;
 try{
  const bitmap=await createImageBitmap(blob);
  const canvas=new OffscreenCanvas(bitmap.width,bitmap.height);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(bitmap,0,0);bitmap.close();
  const {width,height}=canvas;
  const image=ctx.getImageData(0,0,width,height),pixels=image.data;
  const light=new Float32Array(width*height),blur=new Float32Array(light.length);
  for(let i=0;i<light.length;i++){
   const k=i*4;light[i]=.2126*pixels[k]+.7152*pixels[k+1]+.0722*pixels[k+2];
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=y*width+x;
   blur[i]=(light[y*width+Math.max(0,x-1)]+2*light[i]+light[y*width+Math.min(width-1,x+1)])*.25;
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=y*width+x,k=i*4,l=light[i];
   const smooth=(blur[Math.max(0,y-1)*width+x]+2*blur[i]+blur[Math.min(height-1,y+1)*width+x])*.25;
   const detail=l-smooth,contrast=Math.abs(detail);
   // Suppress JPEG noise and avoid sharpening already hard silhouettes.
   const gain=Math.min(1,Math.max(0,(contrast-1.8)/5))*Math.max(0,1-Math.max(0,contrast-32)/42);
   const shadow=4.5*Math.sin(Math.PI*l/255)*(1-l/255);
   const delta=Math.max(-12,Math.min(12,detail*1.15*gain))+shadow;
   for(let c=0;c<3;c++)pixels[k+c]=Math.round(Math.max(0,Math.min(255,pixels[k+c]+delta)));
  }
  ctx.putImageData(image,0,0);
  const restored=await canvas.convertToBlob({type:'image/jpeg',quality:.93});
  self.postMessage({id,blob:restored});
 }catch(error){self.postMessage({id,error:String(error)});}
};
