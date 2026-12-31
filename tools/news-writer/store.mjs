/** The news-data branch as a small store: one file per article, one index, one state. */
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
/** The site reads at most 400 rows. Nobody misses an old preview; an article the owner approved or opened to Google never leaves. */
export const KEEP=400;
const worth=i=>i.status!=='live'?0:i.indexable||i.key?.startsWith('approved:')?2:1;
export function trim(items,keep=KEEP){
 const extra=items.length-keep;if(extra<=0)return items;
 const out=new Set([...items].sort((a,b)=>worth(a)-worth(b)||a.publishedAt.localeCompare(b.publishedAt)).slice(0,extra));
 return items.filter(i=>!out.has(i));
}
const read=(p,empty)=>existsSync(p)?JSON.parse(readFileSync(p,'utf8')):empty;
const save=(p,v)=>writeFileSync(p,JSON.stringify(v,null,1)+'\n');
export function openStore(dir){
 mkdirSync(join(dir,'articles'),{recursive:true});
 const index=read(join(dir,'index.json'),{v:1,items:[]}),state=read(join(dir,'state.json'),{date:'',calls:0,tokens:0,failures:{}});
 const file=id=>{if(!/^[0-9a-f]{8}$/.test(id))throw Error('bad id');return join(dir,'articles',id+'.json');};
 const row=a=>({id:a.id,kind:a.kind,topic:a.topic,rubric:a.rubric||null,publishedAt:a.publishedAt,status:a.status,indexable:a.indexable,uk:{title:a.uk.title,lead:a.uk.lead},en:{title:a.en.title,lead:a.en.lead},urls:a.sources.map(s=>s.url),key:a.key});
 return {index,state,
  has:id=>existsSync(file(id)),get:id=>read(file(id),null),
  put(a){save(file(a.id),a);index.items=trim([row(a),...index.items.filter(x=>x.id!==a.id)].sort((x,y)=>y.publishedAt.localeCompare(x.publishedAt)));},
  /** The last refused drafts with reasons: the material for the next improvement of the rules. */
  reject(r){const p=join(dir,'rejected.json');save(p,[r,...read(p,[])].slice(0,40));},
  flush(){index.updatedAt=new Date().toISOString();save(join(dir,'index.json'),index);save(join(dir,'state.json'),state);writeFileSync(join(dir,'README.md'),preview(index.items,id=>read(file(id),null)));}
 };
}
/** What the owner reads on GitHub during the trial week. */
export function preview(items,get){
 const cell=s=>String(s).replace(/[|\r\n]/g,' '),safe=s=>String(s).replace(/[<>]/g,'');
 const head='# Автоматичні статті Galaxiora\n\n`preview` — бачите лише ви тут. `live` — є на сайті. «Google: так» — ви відкрили статтю для пошуку.\n\nКеруйте статтями так: Actions → **News: review** → Run workflow.\n\n| Код | Тема | Стан | Google | Назва |\n|---|---|---|---|---|\n';
 const table=items.slice(0,60).map(i=>`| \`${i.id}\` | ${i.topic} | ${i.status} | ${i.indexable?'так':'ні'} | ${cell(i.uk.title)} |`).join('\n');
 const full=items.slice(0,16).map(i=>get(i.id)).filter(Boolean).map(a=>`## ${safe(a.uk.title)}\n\n\`${a.id}\` · ${a.topic} · ${a.publishedAt.slice(0,16).replace('T',' ')}${a.quality?' · оцінки критика '+a.quality.marks.join('/'):''}\n\n**${safe(a.uk.lead)}**\n\n`+a.uk.sections.map(s=>'### '+safe(s.heading)+'\n\n'+s.paragraphs.map(safe).join('\n\n')).join('\n\n')+(a.sources.length?'\n\nДжерела: '+a.sources.map(s=>`[${cell(s.publisher)}](${s.url})`).join(', '):'')).join('\n\n---\n\n');
 return head+table+'\n\n'+full+'\n';
}
