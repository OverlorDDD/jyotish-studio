import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {academyPreviewEnabled,checkedBytes,ACADEMY_PREVIEW_SANDBOX,ACADEMY_LESSONS_EN,readAcademyPreview,extractPreview,academyProductionEnabled,academyCourseLanguage,academyLessonHref,academyMediaUrl,ACADEMY_LANGUAGES} from '../apps/web/lib/academy-preview.ts';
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
test('five reviewed lesson candidates',()=>assert.deepEqual(ACADEMY_LESSONS_EN.map(x=>x.status),['review','review','review','review','review']));
test('invalid export rejected',()=>assert.throws(()=>extractPreview('<html/>'),/INVALID_EXPORT/));
test('artifact access fails closed when flag disabled',async()=>{
  const old=process.env.ACADEMY_PREVIEW_ENABLED;delete process.env.ACADEMY_PREVIEW_ENABLED;
  try{await assert.rejects(readAcademyPreview(),/PREVIEW_DISABLED/)}finally{if(old!==undefined)process.env.ACADEMY_PREVIEW_ENABLED=old;}
});

test('partial narration is rejected even when scene count matches',()=>{
  const scenes=Array.from({length:11},(_,i)=>({title:String(i),type:'slide',actions:i===0?Array.from({length:43},()=>({type:'speech',text:'example'})):[]}));
  const html='<script type="application/json" id="openmaic-classroom">'+JSON.stringify({stage:{language:'en'},scenes})+'</script><script type="application/json" id="openmaic-media">{}</script>';
  assert.throws(()=>extractPreview(html),/UNEXPECTED_REVISION/);
});

test('course language independent of UI locale; only English is available',()=>{
 assert.equal(academyCourseLanguage('en'),'en');for(const value of ['uk','es','EN',undefined,['en']])assert.equal(academyCourseLanguage(value),null);
 assert.equal(academyLessonHref('uk','signs-and-grahas'),'/uk/academy?language=en&lesson=signs-and-grahas');
 assert.deepEqual(ACADEMY_LANGUAGES.filter(l=>l.available).map(l=>l.id),['en']);
});
test('production requires explicit flag, exact isolated origin and absolute private directory',()=>{
 const env={NODE_ENV:'production',ACADEMY_PUBLIC_ENABLED:'1',NEXT_PUBLIC_ACADEMY_CATALOG_ENABLED:'1',ACADEMY_MEDIA_ORIGIN:'https://academy-media.galaxiora.com',ACADEMY_PREVIEW_DIR:'/srv/private'};
 assert.equal(academyProductionEnabled(env),true);for(const patch of [{NEXT_PUBLIC_ACADEMY_CATALOG_ENABLED:'0'},{ACADEMY_PUBLIC_ENABLED:'0'},{ACADEMY_MEDIA_ORIGIN:'https://galaxiora.com'},{ACADEMY_MEDIA_ORIGIN:'https://academy-media.galaxiora.com.evil.test'},{ACADEMY_PREVIEW_DIR:'relative'}])assert.equal(academyProductionEnabled({...env,...patch}),false);
 assert.equal(academyMediaUrl('lesson-01.html'),'https://academy-media.galaxiora.com/beginner-i/en/lesson-01-editorial-v3.html');
 assert.throws(()=>academyMediaUrl('beginner-i-exam-private.json'),/UNKNOWN_LESSON/);
});

test('shared portal shell has no import of server asset loader',async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('../apps/web/app/components/PortalShell.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(source,/from\s+['"][^'"]*academy-preview['"]/);
 assert.match(source,/NEXT_PUBLIC_ACADEMY_CATALOG_ENABLED/);
});


test('Academy is the first partner link when enabled; other links remain in order',async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('../apps/web/app/components/aura/PartnerMenu.tsx',import.meta.url),'utf8');
 const panel=source.slice(source.indexOf('<div id="gaura-partner-menu"'));
 assert.ok(panel.startsWith('<div id="gaura-partner-menu"'));
 assert.match(panel,/\{academy&&<a href=\{[^}]+\/academy[^}]+\}>Galaxiora Academy/);
 const routes=[...panel.matchAll(/<a href=\{'\/'\+locale\+'([^']+)'\}/g)].map(m=>m[1]);
 assert.deepEqual(routes,['/academy','/experts','/aura','/partners','/partner-program','/partners#contact']);
 assert.match(panel,/\{experts&&<a href=/,'experts stay hidden until the list is open');
 assert.match(panel,/\{program&&<a href=/,'the programme stays hidden until it opens');
});

test('versioned practice media is separate from original and never accepts arbitrary paths',()=>{
 assert.equal(academyMediaUrl('lesson-01.html',true),'https://academy-media.galaxiora.com/beginner-i/en/lesson-01-progress-v3.html');
 assert.equal(academyMediaUrl('lesson-01.html'),'https://academy-media.galaxiora.com/beginner-i/en/lesson-01-editorial-v3.html');
 assert.throws(()=>academyMediaUrl('beginner-i-exam-private.json',true),/UNKNOWN_LESSON/);
});

test('editorial media versions only changed lessons and retains exact Caddy allowlist',async()=>{
 const {readFile}=await import('node:fs/promises');const caddy=await readFile(new URL('../deploy/oracle/academy-media.Caddyfile',import.meta.url),'utf8');
 for(const lesson of ACADEMY_LESSONS_EN){const old=lesson.file,oldProgress=old.replace('.html','-progress-v1.html');const base='https://academy-media.galaxiora.com/beginner-i/en/';assert.equal(academyMediaUrl(old),base+old.replace('.html','-editorial-v3.html'));assert.equal(academyMediaUrl(old,true),base+old.replace('.html','-progress-v3.html'));for(const name of [old,oldProgress,...(['lesson-01.html','lesson-05.html'].includes(old)?['editorial','progress'].map(type=>old.replace('.html','-'+type+'-v2.html')):[]),new URL(academyMediaUrl(old)).pathname.split('/').at(-1),new URL(academyMediaUrl(old,true)).pathname.split('/').at(-1)])assert.ok(caddy.split(/\s+/).includes('/beginner-i/en/'+name));}
 assert.throws(()=>academyMediaUrl('lesson-01-editorial-v3.html'),/UNKNOWN_LESSON/);
});
