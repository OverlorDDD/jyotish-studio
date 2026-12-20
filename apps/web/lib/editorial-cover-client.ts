/** Resize locally to bound the same-origin JSON upload. The server decodes again. */
export async function prepareEditorialCover(file:File):Promise<string>{
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('Choose a JPEG, PNG or WebP image up to 12 MB');
 const bitmap=await createImageBitmap(file);
 try{
  const scale=Math.min(1,1600/bitmap.width,1000/bitmap.height);
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image preview unavailable');
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  for(const quality of [.84,.68,.5]){
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',quality));
   if(!blob||blob.size>1000000)continue;
   const encoded=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('Image read failed'));reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.readAsDataURL(blob);});
   if(encoded&&encoded.length<=1400000)return encoded;
  }
  throw Error('Image too large after optimization');
 }finally{bitmap.close();}
}
