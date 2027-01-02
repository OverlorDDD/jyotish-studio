'use client';
/** News in one list: written here, by the robot and by the editors on GitHub. Rules are on the server, apps/api/src/news-desk-domain.ts. */
import {useEffect,useRef,useState} from 'react';
import {readApiJson} from '../../lib/api-response';
import {prepareEditorialCover} from '../../lib/editorial-cover-client';
import {NEWS_TOPICS,TOPIC_COPY,formatKyiv,type NewsLocale,type NewsTopic} from '../../lib/news-public';
import {autoPath,type AutoArticle} from '../../lib/auto-news';
import {dayWord,deskError,kyivFields,kyivMoment,type DeskDocument,type DeskOpen,type DeskSource,type DeskStory,type DeskTab} from '../../lib/news-desk';
import EditorialTextEditor from './EditorialTextEditor';
import StoryText from './news/StoryText';
import styles from './NewsDesk.module.css';

type Page={counts:Record<DeskTab|'review',number>;more:boolean;branch:boolean;items:DeskStory[]};
type Form={doc:DeskDocument;indexable:boolean;telegram:boolean};
const API='/api/v1/news-desk/',TABS:DeskTab[]=['site','planned','drafts','off'];
const call=async<T,>(path:string,method='GET',body?:unknown)=>readApiJson<T>(await fetch(API+path,{method,credentials:'same-origin',cache:'no-store',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})}));
const fresh=(locale:NewsLocale):Form=>({doc:{topic:'astrology',texts:{[locale]:{title:'',lead:'',body:''}},sources:[],ai:false},indexable:false,telegram:false});
const formOf=(s:DeskOpen):Form=>({doc:s.document,indexable:s.indexable,telegram:s.telegram});
const titleOf=(s:DeskStory,l:NewsLocale)=>(s.texts[l]||s.texts.uk||s.texts.en)!.title;
const pathOf=(s:DeskStory,l:NewsLocale)=>{const lang=s.languages.includes(l)?l:s.languages[0],t=s.texts[lang]!;return autoPath({id:s.id,uk:s.texts.uk||t,en:s.texts.en||t,address:{uk:s.address.uk||(s.texts.uk||t).title,en:s.address.en||(s.texts.en||t).title}},lang);};

export default function NewsDesk({locale,role}:{locale:NewsLocale;role:'ADMIN'|'EDITOR'}){
 const uk=locale==='uk',t=(a:string,b:string)=>uk?a:b,admin=role==='ADMIN';
 const [tab,setTab]=useState<DeskTab>(admin?'site':'drafts'),[topic,setTopic]=useState(''),[q,setQ]=useState(''),[page,setPage]=useState(0);
 const [data,setData]=useState<Page|null>(null),[items,setItems]=useState<DeskStory[]>([]),[tick,setTick]=useState(0);
 const [open,setOpen]=useState<DeskOpen|null>(null),[form,setForm]=useState<Form|null>(null),[base,setBase]=useState('');
 const [lang,setLang]=useState<NewsLocale>(locale),[view,setView]=useState<'text'|'page'>('text'),[wide,setWide]=useState(false);
 const [when,setWhen]=useState({date:'',time:''}),[moving,setMoving]=useState('');
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const top=useRef<HTMLDivElement>(null),dirty=!!form&&JSON.stringify(form)!==base;
 const TAB:Record<DeskTab,string>={site:t('На сайті','On the site'),planned:t('Заплановані','Scheduled'),drafts:t('Чернетки','Drafts'),off:t('Зняті','Taken down')};
 useEffect(()=>{let alive=true;
  const timer=setTimeout(()=>{call<Page>('list?'+new URLSearchParams({tab,topic,q,page:String(page)})).then(r=>{if(!alive)return;setLoading(false);setData(r);setItems(old=>page?[...old,...r.items.filter(x=>!old.some(y=>y.id===x.id))]:r.items);}).catch(e=>{if(alive){setLoading(false);setError(deskError(e,uk));}});},q?300:0);
  return()=>{alive=false;clearTimeout(timer);};
 },[tab,topic,q,page,tick]);
 useEffect(()=>{const stop=(e:BeforeUnloadEvent)=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',stop);return()=>window.removeEventListener('beforeunload',stop);},[dirty]);
 /** Until the fresh list is here its buttons wait: an old row would act on an old version. */
 const reload=()=>{setLoading(true);setPage(0);setTick(x=>x+1);};
 const filter=(fn:()=>void)=>{setPage(0);setError('');setNotice('');setMoving('');fn();};
 const hour=()=>kyivFields(Math.ceil((Date.now()+3600_000)/3600_000)*3600_000);
 async function work(fn:()=>Promise<string|void>){
  setBusy(true);setError('');setNotice('');
  try{const done=await fn();if(done)setNotice(done);}catch(e){setError(deskError(e,uk));}finally{setBusy(false);}
 }
 function show(s:DeskOpen|null){
  const f=s?formOf(s):fresh(locale);
  setOpen(s);setForm(f);setBase(JSON.stringify(f));setLang(f.doc.texts[locale]?locale:(Object.keys(f.doc.texts)[0] as NewsLocale));
  setWhen(s&&s.status==='LIVE'&&!s.visible?kyivFields(s.openAt):hour());
 }
 const start=()=>{setError('');setNotice('');setView('text');show(null);top.current?.scrollIntoView();};
 const edit=(s:DeskStory,as:'text'|'page'='text')=>work(async()=>{show(await call<DeskOpen>('stories/'+s.id));setView(as);top.current?.scrollIntoView();});
 function close(){
  if(dirty&&!window.confirm(t('Незбережені зміни буде втрачено. Вийти?','Unsaved changes will be lost. Leave?')))return;
  setForm(null);setOpen(null);setError('');setNotice('');reload();
 }
 const done=(action:string,s:DeskStory):string=>({publish:t('Опубліковано. На сайті новина з’явиться за пів хвилини.','Published. It appears on the site within half a minute.'),
  schedule:t('Заплановано: ','Scheduled: ')+dayWord(s.openAt,Date.now(),uk)+t(' за Києвом.',' Kyiv time.'),hide:t('Знято з сайту. Повернути можна у вкладці «Зняті».','Taken down. You can return it from the “Taken down” tab.'),
  restore:s.visible?t('Повернуто на сайт.','Back on the site.'):t('Повернуто.','Returned.'),submit:t('Надіслано. Адміністратор прочитає й опублікує.','Sent. The administrator will read and publish it.'),return:t('Повернуто редактору в чернетки.','Returned to the editor’s drafts.'),
  'google-on':t('Відкрито для Google.','Open to Google.'),'google-off':t('Закрито для Google.','Closed to Google.'),original:t('Повернуто початковий текст.','The original text is back.')} as Record<string,string>)[action]||t('Готово.','Done.');
 const act=(s:DeskStory,action:string,at?:string)=>{
  const ask:Record<string,string>={hide:t('Зняти з сайту «','Take down “')+titleOf(s,locale)+t('»?','”?'),publish:t('Опублікувати зараз «','Publish now “')+titleOf(s,locale)+t('»?','”?'),original:t('Прибрати ваші правки й повернути початковий текст?','Drop the corrections and return the original text?')};
  if(ask[action]&&!window.confirm(ask[action]))return;
  void work(async()=>{const next=await call<DeskOpen>('stories/'+s.id+'/action','POST',{action,expectedRevision:s.revision,...(at?{at}:{})});setMoving('');if(form)show(next);else reload();return done(action,next);});
 };
 async function store():Promise<DeskOpen>{
  const f=form!,texts=Object.fromEntries(Object.entries(f.doc.texts).filter(([,x])=>x)) as DeskDocument['texts'];
  const body={document:{...f.doc,texts,sources:f.doc.sources.filter(s=>s.url.trim()||s.title.trim())},...(admin?{indexable:f.indexable,telegram:f.telegram}:{})};
  const next=open?await call<DeskOpen>('stories/'+open.id,'PATCH',{...body,expectedRevision:open.revision}):await call<DeskOpen>('stories','POST',body);
  show(next);return next;
 }
 const save=()=>work(async()=>{const s=await store();return s.visible?t('Збережено. На сайті зміни з’являться за пів хвилини.','Saved. The site shows the changes within half a minute.'):t('Збережено.','Saved.');});
 /** Save and go out in one press. */
 const out=(action:'publish'|'schedule'|'submit')=>{
  let at:string|undefined;
  if(action==='schedule'){const ms=kyivMoment(when.date,when.time);if(!ms||ms<=Date.now()){setError(t('Виберіть дату й час у майбутньому.','Choose a date and time in the future.'));return;}at=new Date(ms).toISOString();}
  if(action==='publish'&&!window.confirm(t('Опублікувати зараз?','Publish now?')))return;
  void work(async()=>{const s=!open||dirty?await store():open,next=await call<DeskOpen>('stories/'+s.id+'/action','POST',{action,expectedRevision:s.revision,...(at?{at}:{})});show(next);return done(action,next);});
 };
 const move=(s:DeskStory)=>{const ms=kyivMoment(when.date,when.time);if(!ms||ms<=Date.now()){setError(t('Виберіть дату й час у майбутньому.','Choose a date and time in the future.'));return;}act(s,'schedule',new Date(ms).toISOString());};
 const date=<div className={styles.when}><label>{t('Дата, час київський','Date, Kyiv time')}<input type="date" value={when.date} disabled={busy} onChange={e=>setWhen({...when,date:e.target.value})}/></label><label>{t('Час','Time')}<input type="time" value={when.time} disabled={busy} onChange={e=>setWhen({...when,time:e.target.value})}/></label></div>;
 const messages=<>{error&&<p role="alert" className="as-editorial-error">{error}</p>}{notice&&<p role="status" className={styles.notice}>{notice}</p>}</>;
 const who=(s:DeskStory)=>s.origin==='site'?(s.mine?t('ваш текст','your text'):t('редактор','editor')):(s.robot?t('робот','robot'):t('редакція','team'))+(s.edited?t(', виправлено',', corrected'):'');

 if(form){
  const doc=form.doc,langs=(['uk','en'] as const).filter(l=>doc.texts[l]),text=doc.texts[lang]||doc.texts[langs[0]]!,shown=doc.texts[lang]?lang:langs[0];
  const set=(change:Partial<DeskDocument>)=>setForm({...form,doc:{...doc,...change}}),write=(k:'title'|'lead'|'body',v:string)=>set({texts:{...doc.texts,[shown]:{...text,[k]:v}}});
  const source=(i:number,change:Partial<DeskSource>)=>set({sources:doc.sources.map((s,k)=>k===i?{...s,...change,...(change.url!==undefined?{publisher:undefined}:{})}:s)});
  const can=admin||!open||open.status==='DRAFT',other:NewsLocale=shown==='uk'?'en':'uk',en=doc.texts.en?.title||doc.texts.uk?.title||'';
  const t0={...text,sections:[]},article={id:open?.id||'00000000',kind:open?.kind||'rubric',topic:doc.topic,rubric:open?.rubric||null,publishedAt:open?.shownAt||new Date().toISOString(),status:'live',indexable:false,languages:langs,ai:doc.ai,
   uk:{...t0,title:doc.texts.uk?.title||text.title},en:{...t0,title:en},sources:doc.sources.filter(s=>s.url).map(s=>({title:s.title||s.url,url:s.url,publisher:s.publisher||s.url.replace(/^https:\/\/(www\.)?/,'').split('/')[0]})),links:open?.links||[]} as AutoArticle;
  const cover=doc.cover?{src:API+'media/'+doc.cover+'/preview',small:API+'media/'+doc.cover+'/preview',own:true as const}:undefined;
  const live=open?.status==='LIVE';
  return <div className={styles.desk} ref={top}>
   <div className={styles.bar}><h3>{open?t('Виправити новину','Edit the story'):t('Нова новина','New story')}</h3><button type="button" disabled={busy} onClick={close}>{t('До списку','Back to the list')}</button></div>
   <div className={styles.switch} role="group" aria-label={t('Вигляд','View')}><button type="button" aria-pressed={view==='text'} onClick={()=>setView('text')}>{t('Текст','Text')}</button><button type="button" aria-pressed={view==='page'} onClick={()=>setView('page')}>{t('Вигляд на сайті','As on the site')}</button></div>
   <div className={styles.columns} data-view={view}>
    <fieldset className={styles.fields} disabled={busy||!can}>
     <label>{t('Рубрика','Section')}<select value={doc.topic} onChange={e=>set({topic:e.target.value as NewsTopic})}>{NEWS_TOPICS.map(x=><option key={x} value={x}>{TOPIC_COPY[x][locale]}</option>)}</select></label>
     <div className={styles.row}>{langs.map(l=><button key={l} type="button" aria-pressed={shown===l} onClick={()=>setLang(l)}>{l==='uk'?'Українська':'English'}</button>)}
      {langs.length<2&&<button type="button" onClick={()=>{set({texts:{...doc.texts,[other]:{title:'',lead:'',body:''}}});setLang(other);}}>{other==='en'?t('+ Додати англійську','+ Add English'):t('+ Додати українську','+ Add Ukrainian')}</button>}
      {langs.length>1&&open?.origin!=='branch'&&<button type="button" onClick={()=>{if(window.confirm(t('Прибрати цю мову?','Remove this language?'))){const {[shown]:_,...rest}=doc.texts;set({texts:rest});setLang(other);}}}>{t('Прибрати цю мову','Remove this language')}</button>}</div>
     <label>{t('Заголовок','Headline')}<input value={text.title} maxLength={130} onChange={e=>write('title',e.target.value)}/></label>
     <label>{t('Короткий вступ','Introduction')}<textarea rows={3} maxLength={400} value={text.lead} onChange={e=>write('lead',e.target.value)}/></label>
     <EditorialTextEditor key={shown} locale={locale} label={t('Текст','Text')} value={text.body} disabled={busy||!can} onChange={v=>write('body',v)} limit={30000} plain/>
     <div className={styles.block}><b>{t('Обкладинка','Cover')}</b>
      <p>{doc.cover?t('Ваша картинка.','Your picture.'):t('Без вашої картинки сайт підбере свою за рубрикою.','Without your picture the site picks its own for the section.')}</p>
      <div className={styles.row}><label className={styles.file}>{t('Завантажити свою','Upload a picture')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void work(async()=>{const {id}=await call<{id:string}>('media','POST',{data:await prepareEditorialCover(file)});setForm(f=>f&&{...f,doc:{...f.doc,cover:id}});});}}/></label>
       {doc.cover&&<button type="button" onClick={()=>{const {cover:_,...rest}=doc;setForm({...form,doc:rest});}}>{t('Прибрати','Remove')}</button>}</div></div>
     <div className={styles.block}><b>{t('Джерела','Sources')}</b>
      {doc.sources.map((s,i)=><div key={i} className={styles.source}><input aria-label={t('Назва джерела ','Source title ')+(i+1)} placeholder={t('Назва','Title')} value={s.title} onChange={e=>source(i,{title:e.target.value})}/><input aria-label={t('Посилання ','Link ')+(i+1)} placeholder="https://" inputMode="url" value={s.url} onChange={e=>source(i,{url:e.target.value.trim()})}/><button type="button" onClick={()=>set({sources:doc.sources.filter((_,k)=>k!==i)})}>{t('Прибрати','Remove')}</button></div>)}
      {doc.sources.length<8&&<div className={styles.row}><button type="button" onClick={()=>set({sources:[...doc.sources,{title:'',url:''}]})}>{t('+ Джерело','+ Source')}</button></div>}</div>
    </fieldset>
    <div className={styles.preview}><div className={styles.bar}><b>{t('Так побачить читач','What the reader sees')}</b><div className={styles.row+' '+styles.sizes}><button type="button" aria-pressed={!wide} onClick={()=>setWide(false)}>{t('Телефон','Phone')}</button><button type="button" aria-pressed={wide} onClick={()=>setWide(true)}>{t('Комп’ютер','Computer')}</button></div></div>
     <div className={styles.sheet} data-wide={wide} data-testid="news-preview" onClickCapture={e=>{if((e.target as HTMLElement).closest('a'))e.preventDefault();}}><StoryText article={article} locale={shown} cover={cover} share="https://galaxiora.com"/></div></div>
   </div>
   <div className={styles.finish}>
    <div className={styles.checks}>
     {admin&&<label><input type="checkbox" checked={form.indexable} disabled={busy} onChange={e=>setForm({...form,indexable:e.target.checked})}/>{t('Показувати в Google','Show in Google')}</label>}
     {admin&&<label><input type="checkbox" checked={form.telegram} disabled={busy} onChange={e=>setForm({...form,telegram:e.target.checked})}/>{t('Можна в Telegram','May go to Telegram')}</label>}
     {open?.origin==='branch'?<span>{t('Цю статтю підготував ШІ, примітка лишається. Адреса не зміниться.','AI prepared this article, the note stays. The address does not change.')}</span>:<label><input type="checkbox" checked={doc.ai} disabled={busy||!can} onChange={e=>set({ai:e.target.checked})}/>{t('Текст підготував ШІ','The text was prepared by AI')}</label>}
    </div>
    {messages}
    {open?.status==='REVIEW'&&!admin&&<p>{t('Новина на перевірці в адміністратора.','The administrator is reading this story.')}</p>}
    <div className={styles.row}>
     {admin&&live&&<button type="button" className={styles.gold} disabled={busy||!dirty} onClick={save}>{t('Зберегти зміни','Save changes')}</button>}
     {admin&&!open?.visible&&<button type="button" className={live?undefined:styles.gold} disabled={busy} onClick={()=>out('publish')}>{t('Опублікувати зараз','Publish now')}</button>}
     {!admin&&can&&<button type="button" className={styles.gold} disabled={busy} onClick={()=>out('submit')}>{t('Надіслати на перевірку','Send for review')}</button>}
     {can&&!live&&<button type="button" disabled={busy||!!open&&!dirty} onClick={save}>{open&&open.status!=='DRAFT'?t('Зберегти зміни','Save changes'):t('Зберегти чернетку','Save draft')}</button>}
     {open?.visible&&<a href={pathOf(open,locale)} target="_blank">{t('Відкрити на сайті','Open on the site')}</a>}
     {admin&&open?.status==='REVIEW'&&<button type="button" disabled={busy||dirty} onClick={()=>act(open,'return')}>{t('Повернути редактору','Return to the editor')}</button>}
     {admin&&open?.edited&&<button type="button" disabled={busy||dirty} onClick={()=>act(open,'original')}>{t('Повернути початковий текст','Return the original text')}</button>}
     {admin&&live&&<button type="button" className={styles.red} disabled={busy||dirty} onClick={()=>act(open!,'hide')}>{t('Зняти з сайту','Take down')}</button>}
    </div>
    {admin&&!open?.visible&&<div className={styles.plan}>{date}<button type="button" disabled={busy} onClick={()=>out('schedule')}>{live?t('Перенести дату','Move the date'):t('Запланувати','Schedule')}</button></div>}
   </div>
  </div>;
 }
 return <div className={styles.desk} ref={top}>
  <div className={styles.bar}><h3>{t('Новини','News')}</h3><button type="button" className={styles.gold} onClick={start}>{t('Написати новину','Write a story')}</button></div>
  <div className={styles.tabs} role="group" aria-label={t('Стан','State')}>{TABS.map(x=><button key={x} type="button" aria-pressed={tab===x} onClick={()=>filter(()=>setTab(x))}>{TAB[x]}{data?' · '+data.counts[x]:''}</button>)}</div>
  <div className={styles.filters}><label>{t('Знайти','Find')}<input type="search" value={q} maxLength={100} placeholder={t('Слово із заголовка','A word of the headline')} onChange={e=>{const v=e.target.value;filter(()=>setQ(v));}}/></label>
   <label>{t('Рубрика','Section')}<select value={topic} onChange={e=>{const v=e.target.value;filter(()=>setTopic(v));}}><option value="">{t('Усі','All')}</option>{NEWS_TOPICS.map(x=><option key={x} value={x}>{TOPIC_COPY[x][locale]}</option>)}</select></label></div>
  {messages}
  {data&&!data.branch&&<p role="status">{t('Статті робота зараз не завантажуються. Ваші новини працюють.','The robot’s articles do not load right now. Your stories work.')}</p>}
  {data&&items.length===0&&<p>{t('Тут поки порожньо.','Nothing here yet.')}</p>}
  <ul className={styles.list}>{items.map(s=><li key={s.id} data-story={s.id}>
   <div className={styles.about}><small><b>{TOPIC_COPY[s.topic][locale]}</b> · {s.tab==='planned'?dayWord(s.openAt,Date.now(),uk):s.tab==='drafts'?(s.status==='REVIEW'?t('чекає на перевірку','waiting for review'):t('чернетка','draft')):s.shownAt?formatKyiv(s.shownAt,locale,{day:'numeric',month:'long'}):t('без дати','no date')} · {who(s)}</small>
    <strong>{titleOf(s,locale)}</strong><small>{s.languages.map(l=>l==='uk'?t('українська','Ukrainian'):t('англійська','English')).join(', ')} · Google: {s.indexable?t('так','yes'):t('ні','no')}{s.tab==='site'?' · '+t('відкрили: ','opened: ')+(s.reads||0):''}</small></div>
   <div className={styles.buttons}>
    {s.visible?<a href={pathOf(s,locale)} target="_blank">{t('Дивитися','View')}</a>:<button type="button" disabled={busy||loading} onClick={()=>edit(s,'page')}>{t('Дивитися','View')}</button>}
    {(admin||s.status==='DRAFT')&&<button type="button" disabled={busy||loading} onClick={()=>edit(s)}>{t('Виправити','Edit')}</button>}
    {admin&&s.tab==='planned'&&<button type="button" disabled={busy||loading} aria-expanded={moving===s.id} onClick={()=>{setWhen(kyivFields(s.openAt));setMoving(moving===s.id?'':s.id);}}>{t('Перенести дату','Move the date')}</button>}
    {admin&&!s.visible&&s.tab!=='off'&&<button type="button" disabled={busy||loading} onClick={()=>act(s,'publish')}>{t('Опублікувати зараз','Publish now')}</button>}
    {admin&&s.status==='LIVE'&&<button type="button" disabled={busy||loading} onClick={()=>act(s,s.indexable?'google-off':'google-on')}>{s.indexable?t('Закрити для Google','Close to Google'):t('Відкрити для Google','Open to Google')}</button>}
    {admin&&s.status==='LIVE'&&<button type="button" className={styles.red} disabled={busy||loading} onClick={()=>act(s,'hide')}>{t('Зняти','Take down')}</button>}
    {admin&&s.tab==='off'&&<button type="button" disabled={busy||loading} onClick={()=>act(s,'restore')}>{t('Повернути','Return')}</button>}
   </div>
   {moving===s.id&&<div className={styles.plan}>{date}<button type="button" disabled={busy||loading} onClick={()=>move(s)}>{t('Зберегти дату','Save the date')}</button></div>}
  </li>)}</ul>
  {data?.more&&<button type="button" className={styles.more} onClick={()=>setPage(p=>p+1)}>{t('Показати ще','Show more')}</button>}
 </div>;
}
