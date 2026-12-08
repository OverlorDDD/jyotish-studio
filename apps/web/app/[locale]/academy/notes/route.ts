import {academyPreviewEnabled,readAcademyNotes} from '../../../../lib/academy-preview';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'};
export async function GET(_request:Request,{params}:{params:Promise<{locale:string}>}){
  if(!academyPreviewEnabled()||!['en','uk'].includes((await params).locale))return new Response(null,{status:404,headers});
  try{
    const bytes=await readAcademyNotes();
    return new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="Galaxiora-Beginner-I-Reference-Guide.pdf"'}});
  }catch{return new Response(null,{status:404,headers});}
}
