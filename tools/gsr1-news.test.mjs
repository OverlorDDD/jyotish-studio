import test from 'node:test';
import assert from 'node:assert/strict';
import {ownStoryLinks,storyPath} from '../apps/web/lib/news-public.ts';
const row={id:'bb4e2d00-01',title:'Lunar eclipse',titleUk:'Місячне затемнення',sourceKind:'own',source:'Galaxiora',publishedAt:'2026-11-24T12:00:00Z'};
const now=Date.parse('2026-12-21T10:00:00Z');
test('published own links use canonical story paths, retain order and locale',()=>{
 const rows=[row,{...row,id:'abcde012-02'},row];
 for(const l of ['uk','en'])assert.deepEqual(ownStoryLinks(rows,l,now),
  rows.slice(0,2).map(i=>({href:storyPath(i,l),title:l==='uk'?row.titleUk:row.title})));
});
test('exclude external stories, invalid dates, future dates, missing translations and malformed identifiers',()=>{
 for(const data of [{sourceKind:'news',source:'Other'},{titleUk:null},{id:'bad'},{publishedAt:'2027-01-01'}, {publishedAt:'invalid'}])
  assert.deepEqual(ownStoryLinks([{...row,...data}],'uk',now),[]);
 assert.deepEqual(ownStoryLinks([],'en',now),[]);
});
