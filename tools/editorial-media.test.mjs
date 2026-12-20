import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import sharp from 'sharp';
import {saveEditorialCover,readEditorialCover,assertCoverExists} from '../apps/api/src/editorial-media.ts';
test('ED2 actual decoder, content-addressed durable WebP, validation and integrity',async()=>{
 const root=await mkdtemp(join(tmpdir(),'ed2-media-')),old=process.env.EDITORIAL_MEDIA_DIR;
 process.env.EDITORIAL_MEDIA_DIR=root;
 try{
  for(const format of ['jpeg','png','webp']){
   const input=await sharp({create:{width:2000,height:1200,channels:3,background:'#783a90'}}).toFormat(format).toBuffer();
   const {id}=await saveEditorialCover(input.toString('base64'));
   assert.match(id,/^[a-f0-9]{64}$/);
   const output=await readEditorialCover(id),info=await sharp(output).metadata();
   assert.equal(info.format,'webp');assert.ok(info.width<=1600&&info.height<=1000);
   await assertCoverExists({id,alt:{uk:'Фото',en:'Image'}});
  }
  for(const input of ['AAAA',Buffer.from('<svg/>').toString('base64'),'a'.repeat(1400004),'bad!'])await assert.rejects(saveEditorialCover(input));
  await assert.rejects(readEditorialCover('../file'));
  await assert.rejects(assertCoverExists({id:'0'.repeat(64),alt:{uk:'Фото',en:'Image'}}));
  assert.ok((await readdir(root)).every(f=>/^[a-f0-9]{64}\.webp$/.test(f)));
 }finally{if(old===undefined)delete process.env.EDITORIAL_MEDIA_DIR;else process.env.EDITORIAL_MEDIA_DIR=old;await rm(root,{recursive:true,force:true});}
});
