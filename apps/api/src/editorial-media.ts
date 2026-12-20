/** Durable, content-addressed covers. No remote fetches, HTML, SVG or original files. */
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join,resolve,isAbsolute} from 'node:path';
import sharp from 'sharp';
import {EditorialError,type EditorialCover} from './editorial-policy.ts';

export const MAX_COVER_BASE64=1400000;
const MAX_BYTES=1050000;
const ID=/^[a-f0-9]{64}$/;
function mediaDir(){
 const dir=process.env.EDITORIAL_MEDIA_DIR||join(homedir(),'.galaxiora-editorial-media');
 if(!isAbsolute(dir))throw new Error('EDITORIAL_MEDIA_DIR must be absolute');
 return resolve(dir);
}
function pathFor(id:string){
 if(!ID.test(id))throw new EditorialError('missing','Cover not found');
 return join(mediaDir(),id+'.webp');
}
const digest=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
export async function saveEditorialCover(data:string){
 if(typeof data!=='string'||data.length>MAX_COVER_BASE64||data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))
  throw new EditorialError('validation','Invalid image data');
 const input=Buffer.from(data,'base64');
 if(input.length>MAX_BYTES||input.toString('base64')!==data)throw new EditorialError('validation','Invalid image data');
 let output:Buffer;
 try{
  const image=sharp(input,{limitInputPixels:20000000,failOn:'error'});
  const metadata=await image.metadata();
  if(!metadata.format||!['jpeg','png','webp'].includes(metadata.format)||!metadata.width||!metadata.height||(metadata.pages??1)!==1)
   throw new Error('Unsupported format');
  output=await image.rotate().resize({width:1600,height:1000,fit:'inside',withoutEnlargement:true}).webp({quality:80}).toBuffer();
  if(output.length>MAX_BYTES)throw new Error('Output too large');
 }catch{throw new EditorialError('validation','Use a valid JPEG, PNG or WebP image (single frame)');}
 const id=digest(output),dir=mediaDir();
 await mkdir(dir,{recursive:true,mode:0o700});
 const tmp=join(dir,'.'+randomUUID()+'.tmp');
 try{
  await writeFile(tmp,output,{mode:0o600,flag:'wx'});
  await rename(tmp,pathFor(id));
 }finally{await unlink(tmp).catch(()=>{});}
 return {id};
}
export async function readEditorialCover(id:string):Promise<Buffer>{
 try{
  const data=await readFile(pathFor(id));
  if(data.length>MAX_BYTES||digest(data)!==id)throw new Error('Corrupt cover');
  return data;
 }catch{throw new EditorialError('missing','Cover not found');}
}
export async function assertCoverExists(cover?:EditorialCover){
 if(!cover)return;
 try{await readEditorialCover(cover.id);}
 catch{throw new EditorialError('validation','Upload the cover before saving');}
}
