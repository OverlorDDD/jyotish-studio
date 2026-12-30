import {AUTHOR_DAILY_DRAFTS,EditorialError,authorShape,canWrite,validateEditorial,type EditorialAction,type EditorialRole,type EditorialShape} from './editorial-policy.ts';
export const EDITORIAL_USE_CASES='EDITORIAL_USE_CASES';
export interface EditorialPort{
 create(actor:string,shape:EditorialShape):Promise<unknown>;
 /** `owner` limits every read to the articles of one author. */
 list(page?:number,status?:string,owner?:string):Promise<unknown>;
 history(id:string,owner?:string):Promise<unknown>;
 createdSince(owner:string,since:Date):Promise<number>;
 trusted(owner:string):Promise<boolean>;
 edit(actor:string,id:string,revision:number,topic:string,document:unknown,role:EditorialRole):Promise<unknown>;
 transition(actor:string,id:string,revision:number,action:EditorialAction,role:EditorialRole):Promise<unknown>;
}
export class EditorialUseCases{
 private readonly store:EditorialPort;
 constructor(store:EditorialPort){this.store=store;}
 async me(actor:string,role:EditorialRole){return {role,trusted:role!=='AUTHOR'||await this.store.trusted(actor)};}
 async create(actor:string,role:EditorialRole,kind:unknown,slug:unknown,topic:unknown,document:unknown){
  if(!canWrite(role))throw new EditorialError('permission','Editorial access required');
  const shape=validateEditorial(kind,slug,topic,document);
  if(role==='AUTHOR'){authorShape(shape);if(await this.store.createdSince(actor,new Date(Date.now()-864e5))>=AUTHOR_DAILY_DRAFTS)throw new EditorialError('conflict','Too many new articles today');}
  return this.store.create(actor,shape);
 }
 list(actor:string,role:EditorialRole,page?:number,status?:string){
  if(!canWrite(role))throw new EditorialError('permission','Editorial access required');
  return this.store.list(page,status,role==='AUTHOR'?actor:undefined);
 }
 history(actor:string,role:EditorialRole,id:string){
  if(!canWrite(role))throw new EditorialError('permission','Editorial access required');
  return this.store.history(id,role==='AUTHOR'?actor:undefined);
 }
 edit(actor:string,role:EditorialRole,id:string,revision:number,topic:string,document:unknown){
  if(!Number.isSafeInteger(revision)||revision<1)throw new EditorialError('validation','Invalid expected revision');
  return this.store.edit(actor,id,revision,topic,document,role);
 }
 transition(actor:string,role:EditorialRole,id:string,revision:number,action:EditorialAction){
  if(!Number.isSafeInteger(revision)||revision<1)throw new EditorialError('validation','Invalid expected revision');
  if(!Object.hasOwn({submit:1,approve:1,reject:1,publish:1,'publish-direct':1,archive:1,reopen:1},action))
   throw new EditorialError('validation','Unknown editorial action');
  return this.store.transition(actor,id,revision,action,role);
 }
}
