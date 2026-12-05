import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {academyPreviewEnabled,checkedBytes,ACADEMY_PREVIEW_SANDBOX,ACADEMY_LESSONS_EN,readAcademyPreview,extractPreview} from '../apps/web/lib/academy-preview.ts';
test('preview is opt-in development only',()=>{
  for(const NODE_ENV of ['production','test',undefined])assert.equal(academyPreviewEnabled({NODE_ENV,ACADEMY_PREVIEW_ENABLED:'1'}),false);
  assert.equal(academyPreviewEnabled({NODE_ENV:'development'}),false);
  assert.equal(academyPreviewEnabled({NODE_ENV:'development',ACADEMY_PREVIEW_ENABLED:'1'}),true);
});
test('changed bytes fail closed',()=>{
  const b=Buffer.from('reviewed'),hash=createHash('sha256').update(b).digest('hex');
  assert.equal(checkedBytes(b,hash),b);
  assert.throws(()=>checkedBytes(Buffer.from('changed'),hash),/HASH_MISMATCH/);
});
test('only scripts, no origin, navigation, forms or popup permissions',()=>assert.equal(ACADEMY_PREVIEW_SANDBOX,'allow-scripts'));
test('one review candidate and four planned lessons',()=>assert.deepEqual(ACADEMY_LESSONS_EN.map(x=>x.status),['review','planned','planned','planned','planned']));
test('invalid export rejected',()=>assert.throws(()=>extractPreview('<html/>'),/INVALID_EXPORT/));
test('artifact access fails closed when flag disabled',async()=>{
  const old=process.env.ACADEMY_PREVIEW_ENABLED;delete process.env.ACADEMY_PREVIEW_ENABLED;
  try{await assert.rejects(readAcademyPreview(),/PREVIEW_DISABLED/)}finally{if(old!==undefined)process.env.ACADEMY_PREVIEW_ENABLED=old;}
});

test('partial narration is rejected even when scene count matches',()=>{
  const scenes=Array.from({length:11},(_,i)=>({title:String(i),type:'slide',actions:i===0?Array.from({length:28},()=>({type:'speech',text:'example'})):[]}));
  const html='<script type="application/json" id="openmaic-classroom">'+JSON.stringify({stage:{language:'en'},scenes})+'</script><script type="application/json" id="openmaic-media">{}</script>';
  assert.throws(()=>extractPreview(html),/UNEXPECTED_REVISION/);
});
