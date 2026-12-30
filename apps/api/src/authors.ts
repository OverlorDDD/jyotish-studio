/** Blog authors. The right is a separate grant, not a role: an expert may also be an author, and no database change is needed.
 * It shares the table of granted rights under its own key and source, so gifts, orders and refunds never touch it. */
import type {PrismaService} from './prisma.ts';
export const AUTHOR_KEY='role:author',AUTHOR_SOURCE='ROLE';
const active={key:AUTHOR_KEY,source:AUTHOR_SOURCE,revokedAt:null};
export const isAuthor=async(db:PrismaService,userId:string)=>!!await db.billingEntitlement.findFirst({where:{...active,userId},select:{id:true}});
export const authorIds=async(db:PrismaService,userIds:string[])=>new Set((await db.billingEntitlement.findMany({where:{...active,userId:{in:userIds}},select:{userId:true}})).map(x=>x.userId));
/** Each grant is its own row with who gave it and when it ended, which is the audit trail. */
export async function setAuthor(db:PrismaService,adminId:string,userId:string,enabled:boolean){
 return db.$transaction(async tx=>{
  // Serialises two clicks on the same person.
  const user=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
  if(!user.length)return null;
  if(!enabled)await tx.billingEntitlement.updateMany({where:{...active,userId},data:{revokedAt:new Date()}});
  else if(!await tx.billingEntitlement.findFirst({where:{...active,userId},select:{id:true}}))await tx.billingEntitlement.create({data:{userId,key:AUTHOR_KEY,source:AUTHOR_SOURCE,grantedBy:adminId}});
  return {author:enabled};
 });
}
