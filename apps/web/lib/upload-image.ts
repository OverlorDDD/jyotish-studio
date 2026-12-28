const MAX_BYTES=1_000_000;
export function fileBase64(blob:Blob):Promise<string>{
 if(blob.size>MAX_BYTES)return Promise.reject(new Error('file'));
 return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]||'');r.onerror=()=>reject(new Error('file'));r.readAsDataURL(blob);});
}
/** Phone photos are several megabytes. Reduce them in the browser before sending; this also drops location metadata. */
export async function shrinkImage(file:File,side:number):Promise<string>{
 const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
 try{
  for(let edge=side,quality=.86;edge>=500;edge=Math.round(edge*.75),quality=.78){
   const scale=Math.min(1,edge/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   const ctx=canvas.getContext('2d');if(!ctx)throw new Error('file');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/jpeg',quality));
   if(blob&&blob.size<=MAX_BYTES)return await fileBase64(blob);
  }
  throw new Error('file');
 }finally{bitmap.close();}
}
