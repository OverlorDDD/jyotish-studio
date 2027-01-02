/** Blog authors. The right is a separate grant, not a role: an expert may also be an author, and no database change is needed.
 * It shares the table of granted rights under its own key and source, so gifts, orders and refunds never touch it. */
import type {PrismaService} from './prisma.ts';
export const AUTHOR_KEY='role:author',NEWS_EDITOR_KEY='role:news-editor',AUTHOR_SOURCE='ROLE';
const active=(key:string)=>({key,source:AUTHOR_SOURCE,revokedAt:null});
const has=async(db:PrismaService,userId:string,key:string)=>!!await db.billingEntitlement.findFirst({where:{...active(key),userId},select:{id:true}});
const holders=async(db:PrismaService,userIds:string[],key:string)=>new Set((await db.billingEntitlement.findMany({where:{...active(key),userId:{in:userIds}},select:{userId:true}})).map(x=>x.userId));
export const isAuthor=(db:PrismaService,userId:string)=>has(db,userId,AUTHOR_KEY);
/** «Редактор новин»: writes news and sends them to the administrator. */
export const isNewsEditor=(db:PrismaService,userId:string)=>has(db,userId,NEWS_EDITOR_KEY);
export const authorIds=(db:PrismaService,userIds:string[])=>holders(db,userIds,AUTHOR_KEY);
export const newsEditorIds=(db:PrismaService,userIds:string[])=>holders(db,userIds,NEWS_EDITOR_KEY);
/** Each grant is its own row with who gave it and when it ended, which is the audit trail. */
async function setGrant(db:PrismaService,adminId:string,userId:string,enabled:boolean,key:string){
 return db.$transaction(async tx=>{
  // Serialises two clicks on the same person.
  const user=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
  if(!user.length)return false;
  if(!enabled)await tx.billingEntitlement.updateMany({where:{...active(key),userId},data:{revokedAt:new Date()}});
  else if(!await tx.billingEntitlement.findFirst({where:{...active(key),userId},select:{id:true}}))await tx.billingEntitlement.create({data:{userId,key,source:AUTHOR_SOURCE,grantedBy:adminId}});
  return true;
 });
}
export const setAuthor=async(db:PrismaService,adminId:string,userId:string,enabled:boolean)=>await setGrant(db,adminId,userId,enabled,AUTHOR_KEY)?{author:enabled}:null;
export const setNewsEditor=async(db:PrismaService,adminId:string,userId:string,enabled:boolean)=>await setGrant(db,adminId,userId,enabled,NEWS_EDITOR_KEY)?{newsEditor:enabled}:null;
