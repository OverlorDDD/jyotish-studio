'use client';
import {useEffect,useState} from 'react';
import {CheckCircle2,FileClock,Save,Send,Archive,RotateCcw,ShieldCheck,ExternalLink} from 'lucide-react';
import Link from 'next/link';
import {readApiJson} from '../../lib/api-response';
import {parseQuizChoices,quizChoiceCountMessage} from '../../lib/editorial-quiz';
import EditorialTextEditor from './EditorialTextEditor';
import EditorialBody from './EditorialBody';
import {prepareEditorialCover} from '../../lib/editorial-cover-client';
import {coverPath,entryBase,fillLanguages,type Cover,type EditorialDocument} from '../../lib/editorial-public';
import {slugFromTitle} from '../../lib/editorial-slug';
import type {PortalLocale} from '../../lib/brand';

type Both={uk:string;en:string};
type ContentDoc=EditorialDocument;
type Item={id:string;kind:'ACADEMY'|'YOGA';slug:string;topic:string;status:string;revision:number;document:ContentDoc;updatedAt:string;publishedAt:string|null};
type Version={id:string;revision:number;action:string;actorId:string;createdAt:string};
type Staff='ADMIN'|'SUPPORT'|'AUTHOR'|'MEMBER';
type Draft={
 langs:PortalLocale[];authorName:string;authorAbout:string;
 kind:'ACADEMY'|'YOGA';slug:string;topic:string;quizEnabled:boolean;cover?:Cover;
 titleUk:string;titleEn:string;summaryUk:string;summaryEn:string;
 bodyUk:string;bodyEn:string;safetyUk:string;safetyEn:string;
 questionUk:string;questionEn:string;choicesUk:string;choicesEn:string;
 explanationUk:string;explanationEn:string;correct:0|1|2;
};
const fresh=(lang:PortalLocale,author?:EditorialDocument['author']):Draft=>({langs:[lang],authorName:author?.name||'',authorAbout:author?.about||'',kind:'ACADEMY',slug:'',topic:'jyotish',quizEnabled:false,titleUk:'',titleEn:'',summaryUk:'',summaryEn:'',
 bodyUk:'',bodyEn:'',safetyUk:'',safetyEn:'',questionUk:'',questionEn:'',choicesUk:'',choicesEn:'',
 explanationUk:'',explanationEn:'',correct:0});
const topics={ACADEMY:['jyotish','western','panchanga','tarot','astronomy','practice'],YOGA:['breathing','mobility','meditation']} as const;
const topicNames:Record<string,Both>={
 jyotish:{uk:'Ведична астрологія та Джйотіш',en:'Vedic Astrology & Jyotish'},western:{uk:'Західна астрологія',en:'Western Astrology'},
 panchanga:{uk:'Панчанга й ведичний календар',en:'Panchanga & Vedic Calendar'},tarot:{uk:'Таро та символізм',en:'Tarot & Symbolism'},
 astronomy:{uk:'Астрономія та Місяць',en:'Astronomy & the Moon'},practice:{uk:'Усвідомленість і практики',en:'Mindfulness & Practice'},
 breathing:{uk:'Дихальні практики',en:'Breathing'},mobility:{uk:'Рухливість і розминка',en:'Mobility'},meditation:{uk:'Медитація',en:'Meditation'}
};
const statusNames:Record<string,Both>={DRAFT:{uk:'Чернетки',en:'Drafts'},IN_REVIEW:{uk:'На перевірці',en:'In review'},APPROVED:{uk:'Схвалені',en:'Approved'},PUBLISHED:{uk:'Опубліковані',en:'Published'},ARCHIVED:{uk:'Архів',en:'Archived'}};
const transitions:{[k:string]:{textUk:string;textEn:string;admin:boolean}}={
 submit:{textUk:'Надіслати на перевірку',textEn:'Submit for review',admin:false},
 approve:{textUk:'Схвалити',textEn:'Approve',admin:true},
 reject:{textUk:'Повернути в чернетки',textEn:'Return to draft',admin:true},
 'publish-direct':{textUk:'Опублікувати одразу',textEn:'Publish directly',admin:true},
 publish:{textUk:'Опублікувати',textEn:'Publish',admin:true},
 archive:{textUk:'Зняти з публікації',textEn:'Archive publication',admin:true},
 reopen:{textUk:'Повернути в роботу',textEn:'Reopen draft',admin:true}
};
const actionByStatus:Record<string,string[]>={DRAFT:['publish-direct','submit'],IN_REVIEW:['approve','reject','publish-direct'],APPROVED:['publish','reject'],PUBLISHED:['archive'],ARCHIVED:['reopen']};
const oneStatus:Record<string,Both>={DRAFT:{uk:'Чернетка',en:'Draft'},IN_REVIEW:{uk:'На перевірці',en:'In review'},APPROVED:{uk:'Схвалено',en:'Approved'},PUBLISHED:{uk:'Опубліковано',en:'Published'},ARCHIVED:{uk:'Знято з публікації',en:'Taken down'}};
/** Server answers an author may meet, in plain words. */
const plainErrors:[RegExp,Both][]=[
 [/slug already exists/i,{uk:'Стаття з такою адресою вже є. Змініть адресу.',en:'An article with this address already exists. Change the address.'}],
 [/slug|reserved/i,{uk:'Адреса: лише маленькі латинські літери, цифри й дефіси, до 80 знаків. Спробуйте іншу.',en:'Address: lowercase Latin letters, digits and hyphens, up to 80 characters. Try another one.'}],
 [/too many new articles/i,{uk:'За добу можна створити до 10 статей. Продовжте завтра.',en:'You can create up to 10 articles a day. Please continue tomorrow.'}],
 [/revision conflict|concurrently/i,{uk:'Статтю вже змінили в іншому вікні. Скопіюйте свій текст і оновіть список.',en:'The article was changed in another window. Copy your text and refresh the list.'}],
 [/insufficient editorial permission/i,{uk:'Цю статтю має опублікувати адміністратор. Натисніть «Надіслати на перевірку».',en:'The administrator has to publish this article. Use “Submit for review”.'}],
 [/author\.name/i,{uk:'Ім’я автора: від 2 до 60 знаків.',en:'Author name: 2 to 60 characters.'}]
];
function docFrom(form:Draft):ContentDoc{
 // Only the chosen languages are saved.
 const both=(uk:string,en:string)=>Object.fromEntries(form.langs.map(l=>[l,l==='uk'?uk:en])) as Both;
 const cover=form.cover&&{...form.cover,alt:both(form.cover.alt.uk?.trim()||form.titleUk,form.cover.alt.en?.trim()||form.titleEn)};
 const value:ContentDoc={title:both(form.titleUk,form.titleEn),summary:both(form.summaryUk,form.summaryEn),
  body:both(form.bodyUk,form.bodyEn),...(cover?{cover}:{}),
  ...(form.authorName.trim()?{author:{name:form.authorName.trim(),...(form.authorAbout.trim()?{about:form.authorAbout.trim()}:{})}}:{})};
 if(form.kind==='YOGA'&&form.langs.every(l=>(l==='uk'?form.safetyUk:form.safetyEn).trim()))value.safety=both(form.safetyUk,form.safetyEn);
 if(form.kind==='ACADEMY'&&form.quizEnabled){
  const uk=parseQuizChoices(form.choicesUk),en=parseQuizChoices(form.choicesEn);
  value.quiz={question:both(form.questionUk,form.questionEn),choices:[0,1,2].map(i=>both(uk[i]||'',en[i]||'')) as [Both,Both,Both],
   correct:form.correct,explanation:both(form.explanationUk,form.explanationEn)};
 }
 return value;
}
function formFrom(item:Item):Draft{
 const doc=fillLanguages(item.document);
 return {langs:(['uk','en'] as const).filter(l=>doc.title[l]),authorName:doc.author?.name||'',authorAbout:doc.author?.about||'',kind:item.kind,slug:item.slug,topic:item.topic,quizEnabled:!!doc.quiz,cover:doc.cover,
  titleUk:doc.title.uk,titleEn:doc.title.en,summaryUk:doc.summary.uk,summaryEn:doc.summary.en,
  bodyUk:doc.body.uk,bodyEn:doc.body.en,safetyUk:doc.safety?.uk||'',safetyEn:doc.safety?.en||'',
  questionUk:doc.quiz?.question.uk||'',questionEn:doc.quiz?.question.en||'',
  choicesUk:doc.quiz?.choices.map(x=>x.uk).join('\n')||'',choicesEn:doc.quiz?.choices.map(x=>x.en).join('\n')||'',
  explanationUk:doc.quiz?.explanation.uk||'',explanationEn:doc.quiz?.explanation.en||'',
  correct:doc.quiz?.correct||0};
}
export default function EditorialWorkspace({locale}:{locale:PortalLocale}){
 const uk=locale==='uk';
 const [role,setRole]=useState<Staff>('MEMBER'),[items,setItems]=useState<Item[]>([]),
  [form,setForm]=useState<Draft>(()=>fresh(locale)),[selected,setSelected]=useState<Item|null>(null),
  [revisions,setRevisions]=useState<Version[]>([]),[busy,setBusy]=useState(false),
  [ready,setReady]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [page,setPage]=useState(0),[status,setStatus]=useState(''),[preview,setPreview]=useState(false),[editLocale,setEditLocale]=useState<PortalLocale>(locale);
 const [trusted,setTrusted]=useState(true),[blank,setBlank]=useState<Draft>(()=>fresh(locale)),[ownSlug,setOwnSlug]=useState(false);
 const isAuthor=role==='AUTHOR';
 const isAdmin=role==='ADMIN',editable=!selected||selected.status==='DRAFT'||(isAdmin||isAuthor)&&selected.status==='PUBLISHED';
 const dirty=JSON.stringify(form)!==JSON.stringify(selected?formFrom(selected):blank);
 const allowed=(action:string)=>isAuthor?['submit','archive','reopen'].includes(action)||trusted&&action==='publish-direct'&&selected?.status==='DRAFT':!transitions[action].admin||isAdmin;
 const say=(e:unknown)=>{const text=e instanceof Error?e.message:String(e);return plainErrors.find(([re])=>re.test(text))?.[1][locale]??text;};
 const entryUrl=(item:Item,lang:PortalLocale)=>'/'+lang+'/'+entryBase(item)+'/'+item.slug;
 const abandon=()=>!dirty||window.confirm(uk?'Незбережені зміни буде втрачено. Продовжити?':'Discard unsaved changes?');
 useEffect(()=>{const handler=(e:BeforeUnloadEvent)=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);},[dirty]);
 const listUrl=(nextPage:number,nextStatus:string)=>'/api/v1/editorial/entries?page='+nextPage+(nextStatus?'&status='+nextStatus:'');
 async function refresh(nextPage=page,nextStatus=status){
  const data=await readApiJson<Item[]>(await fetch(listUrl(nextPage,nextStatus),{credentials:'same-origin',cache:'no-store'}));
  setItems(data);setPage(nextPage);setStatus(nextStatus);return data;
 }
 useEffect(()=>{
  let alive=true;
  (async()=>{
   const me=await readApiJson<{role:Staff|null;trusted:boolean}>(await fetch('/api/v1/editorial/me',{credentials:'same-origin',cache:'no-store'}));
   if(!alive||!me.role)return;
   const entries=await readApiJson<Item[]>(await fetch(listUrl(0,''),{credentials:'same-origin',cache:'no-store'}));
   if(!alive)return;
   // The author types the name once; the next article starts with it.
   const empty=fresh(locale,me.role==='AUTHOR'?entries.find(x=>x.document.author)?.document.author:undefined);
   setBlank(empty);setForm(empty);setTrusted(me.trusted);setItems(entries);setRole(me.role);
  })()
   .catch(e=>{if(alive)setError(e instanceof Error?e.message:String(e))})
   .finally(()=>{if(alive)setReady(true)});
  return()=>{alive=false};
 },[]);
 function editField<K extends keyof Draft>(field:K,value:Draft[K]){
  setForm(previous=>({...previous,[field]:value}));
 }
 async function operate(fn:()=>Promise<void>){
  setBusy(true);setError('');setNotice('');
  try{await fn();await refresh();}
  catch(e){setError(say(e))}
  finally{setBusy(false);}
 }
 async function request(method:'POST'|'PATCH',path:string,body:unknown){
  return readApiJson<Item>(await fetch('/api/v1/editorial/'+path,{method,credentials:'same-origin',
   headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));
 }
 function pick(item:Item|null){
  if(!abandon())return;
  const next=item?formFrom(item):blank;
  setSelected(item);setForm(next);setRevisions([]);setError('');setNotice('');setPreview(false);setOwnSlug(false);
  setEditLocale(next.langs.includes(locale)?locale:next.langs[0]);
 }
 function addLanguage(lang:PortalLocale){setForm(f=>f.langs.includes(lang)?f:{...f,langs:(['uk','en'] as const).filter(l=>l===lang||f.langs.includes(l))});setEditLocale(lang);}
 function removeLanguage(lang:PortalLocale){
  if(!window.confirm(uk?'Прибрати цю мовну версію? Після збереження її текст зникне зі статті.':'Remove this language version? Its text disappears from the article after you save.'))return;
  const rest=form.langs.filter(l=>l!==lang);
  setForm(f=>({...f,langs:rest}));setEditLocale(rest[0]);
 }
 function gap():string{
  for(const l of form.langs){
   const v=(k:'title'|'summary'|'body')=>String(form[(k+(l==='uk'?'Uk':'En')) as keyof Draft]).trim();
   const where=form.langs.length>1?(l==='uk'?(uk?' (українська)':' (Ukrainian)'):(uk?' (англійська)':' (English)')):'';
   if(!v('title'))return (uk?'Напишіть назву':'Write a title')+where+'.';
   if(!v('summary'))return (uk?'Напишіть короткий опис, одне-два речення':'Write a short description, one or two sentences')+where+'.';
   if(!v('body'))return (uk?'Додайте текст статті':'Add the text')+where+'.';
  }
  return isAuthor&&form.authorName.trim().length<2?(uk?'Впишіть ім’я, яким підписати статтю.':'Enter the name to sign the article with.'):'';
 }
 async function save(){
  if(!editable)return;
  const missing=gap();
  if(missing){setNotice('');setError(missing);return;}
  if(selected?.status==='PUBLISHED'&&!window.confirm(uk?'Оновити опублікований матеріал?':'Update this live publication?'))return;
  if(form.kind==='ACADEMY'&&form.quizEnabled){
   if(form.langs.some(l=>parseQuizChoices(l==='uk'?form.choicesUk:form.choicesEn).length!==3)){
    setError(uk?'У тесті потрібно рівно 3 непорожні відповіді кожною мовою статті. Порожні рядки можна залишати.':'The quiz needs exactly 3 non-empty answers in every language of the article. Blank spacer lines are fine.');
    return;
   }
  }
  await operate(async()=>{
   const payload={topic:form.topic,document:docFrom(form)};
   const updated=selected?
    await request('PATCH','entries/'+selected.id,{...payload,expectedRevision:selected.revision}):
    await request('POST','entries',{...payload,kind:form.kind,slug:form.slug});
   setSelected(updated);setForm(formFrom(updated));setRevisions([]);
   if(isAuthor)setBlank(fresh(locale,updated.document.author));
   setNotice(updated.status==='PUBLISHED'?(uk?'Публікацію оновлено.':'Publication updated.'):(uk?'Чернетку збережено.':'Draft saved.'));
  });
 }
 async function advance(action:string){
  if(!selected||dirty)return;
  if(['publish','publish-direct','archive'].includes(action)&&!window.confirm(uk?'Підтвердити зміну публікації?':'Confirm publication change?'))return;
  await operate(async()=>{
   const updated=await request('POST','entries/'+selected.id+'/transition',{action,expectedRevision:selected.revision});
   setSelected(updated);setForm(formFrom(updated));setRevisions([]);
   setNotice(!isAuthor?(uk?'Статус змінено.':'Workflow status updated.'):updated.status==='IN_REVIEW'?(uk?'Надіслано. Адміністратор прочитає й опублікує статтю.':'Sent. The administrator will read and publish it.'):updated.status==='PUBLISHED'?(uk?'Опубліковано.':'Published.'):(uk?'Готово.':'Done.'));
  });
 }
 async function history(){
  if(!selected)return;
  await operate(async()=>{
   const data=await readApiJson<Version[]>(await fetch('/api/v1/editorial/entries/'+selected.id+'/history',{credentials:'same-origin',cache:'no-store'}));
   setRevisions(data);
  });
 }
 const field=(key:keyof Draft,label:string,multiline=false,placeholder='')=><label className="as-editorial-field" key={String(key)}>
  <span>{label}</span>
  {multiline?<textarea rows={key==='bodyUk'||key==='bodyEn'?7:3} value={String(form[key])} placeholder={placeholder}
   disabled={!editable||busy}
   onChange={e=>editField(key,e.target.value as never)}/>:<input disabled={(key==='slug'&&!!selected)||!editable||busy} value={String(form[key])} placeholder={placeholder}
   onChange={e=>{const v=e.target.value;if(key==='slug')setOwnSlug(v!=='');
    setForm(f=>({...f,[key]:v,...(!selected&&!ownSlug&&key===(f.langs[0]==='uk'?'titleUk':'titleEn')?{slug:slugFromTitle(v)}:{})}));}}/>}
  {(key==='choicesUk'||key==='choicesEn')?<span className="as-editorial-field-hint" aria-live="polite" data-testid={'quiz-count-'+key}>
   {quizChoiceCountMessage(String(form[key]),key==='choicesUk')}
  </span>:key==='bodyUk'||key==='bodyEn'?<span className="as-editorial-field-hint">
   {uk?'Символів: ':'Characters: '}{String(form[key]).length.toLocaleString(uk?'uk-UA':'en-US')}
   {uk?' · до 120 000':' · up to 120,000'}
  </span>:null}
 </label>;
 return <section className="as-editorial-workspace" id="editorial" aria-label={uk?'Редакційна панель':'Editorial workspace'}>
  <header>{isAdmin?<Link href={'/'+locale+'/admin'} className="as-editorial-preview">{uk?'До адмінпанелі':'Back to admin'}</Link>:null}
   <h2>{isAuthor?(uk?'Мої статті':'My articles'):uk?'Керування матеріалами':'Content management'}</h2>
   <p>{!isAuthor?(uk?'Статті, уроки та практики. Достатньо однієї мови, другу можна додати будь-коли.':'Articles, lessons and practices. One language is enough, the second can be added at any time.'):
    trusted?(uk?'Пишіть, зберігайте чернетку й публікуйте, коли готово. Статті з’являються в блозі з вашим іменем.':'Write, save a draft and publish when it is ready. Your articles appear in the blog under your name.'):
    (uk?'Напишіть статтю, збережіть і надішліть на перевірку. Першу публікує адміністратор, наступні ви публікуєте самі.':'Write an article, save it and submit it for review. The administrator publishes the first one, after that you publish yourself.')}</p></header>
  {!ready?<p>{uk?'Завантаження редакції…':'Loading editorial workspace…'}</p>:role==='MEMBER'?
   <p role="alert">{error||(uk?'Увійдіть в акаунт, якому дозволено писати статті.':'Sign in to an account that may write articles.')}</p>:<>
   <div className="as-editorial-actions">
    <button className="as-button as-button-secondary" type="button" disabled={busy} onClick={()=>pick(null)}>{isAuthor?(uk?'Нова стаття':'New article'):uk?'Новий матеріал':'New material'}</button>
    <button className="as-button as-button-secondary" type="button" disabled={busy} onClick={()=>operate(async()=>{})}>{uk?'Оновити список':'Refresh list'}</button>
   </div>
   <div className="as-editorial-layout">
    <aside className="as-editorial-sidebar"><h3>{isAuthor?(uk?'Мої статті':'My articles'):uk?'Усі матеріали':'All materials'}</h3>
     <label className="as-editorial-field"><span>{uk?'Статус':'Status'}</span><select disabled={busy} value={status} onChange={e=>{const next=e.target.value;setBusy(true);void refresh(0,next).catch(err=>setError(String(err))).finally(()=>setBusy(false));}}><option value="">{uk?'Усі статуси':'All statuses'}</option>{Object.entries(statusNames).map(([id,label])=><option key={id} value={id}>{label[locale]}</option>)}</select></label>
     {items.length===0?<p>{uk?'Матеріалів поки немає. Створи першу чернетку.':'No content yet. Create the first draft.'}</p>:items.map(item=>
      <button type="button" key={item.id} className={'as-editorial-item '+(selected?.id===item.id?'active':'')}
       disabled={busy} onClick={()=>pick(item)}>
       <span className="as-overline">{isAuthor?oneStatus[item.status]?.[locale]:<>{item.kind} · {item.status} · v{item.revision}</>}</span>
       <strong>{item.document.title[locale]||item.document.title.uk||item.document.title.en}</strong><small>/{entryBase(item)}/{item.slug}</small>
      </button>)}
     <div className="as-editorial-actions"><button type="button" disabled={busy||page===0} onClick={()=>{setBusy(true);void refresh(page-1).catch(e=>setError(String(e))).finally(()=>setBusy(false));}}>{uk?'Назад':'Previous'}</button><span>{page+1}</span><button type="button" disabled={busy||items.length<25} onClick={()=>{setBusy(true);void refresh(page+1).catch(e=>setError(String(e))).finally(()=>setBusy(false));}}>{uk?'Далі':'Next'}</button></div>
    </aside>
    <div className="as-editorial-editor">
     <div className="as-editorial-editor-head"><h3>{selected?(isAuthor?(uk?'Стаття':'Article'):(uk?'Матеріал · редакція ':'Entry · revision ')+selected.revision):(uk?'Нова чернетка':'New draft')}</h3>
      {selected?<span className="as-editorial-pill">{isAuthor?oneStatus[selected.status]?.[locale]:selected.status}</span>:null}</div>
     {selected?.status==='PUBLISHED'?<Link href={entryUrl(selected,selected.document.title[locale]?locale:locale==='uk'?'en':'uk')} target="_blank"
      className="as-editorial-preview">{uk?'Переглянути на сайті':'Open public page'} <ExternalLink size={15}/></Link>:null}
     <div className="as-editorial-field-grid">
      {isAuthor?null:<label className="as-editorial-field"><span>{uk?'Тип матеріалу':'Content type'}</span>
       <select disabled={!!selected} value={form.kind} onChange={e=>setForm(x=>({...x,kind:e.target.value as Draft['kind'],topic:e.target.value==='YOGA'?'mobility':'jyotish'}))}>
        <option value="ACADEMY">GalaxiPedia</option><option value="YOGA">Yoga</option>
       </select></label>}
      <label className="as-editorial-field"><span>{uk?'Категорія':'Topic'}</span>
       <select disabled={!editable||busy} value={form.topic} onChange={e=>editField('topic',e.target.value)}>
        {topics[form.kind].map(x=><option value={x} key={x}>{topicNames[x][locale]}</option>)}</select>
      </label>
      {field('slug',uk?'URL-адреса (латиницею)':'URL slug',false,'my-new-lesson')}
      {form.kind==='ACADEMY'?<>{field('authorName',isAuthor?(uk?'Ваше ім’я під статтею':'Your name on the article'):uk?'Ім’я автора (тоді стаття піде в блог)':'Author name (puts the article in the blog)')}
      {form.authorName.trim()?field('authorAbout',uk?'Коротко про автора (необов’язково)':'About the author (optional)',true):null}</>:null}
     </div>
     <p className="as-editorial-hint">{uk?'Адреса складається сама з назви. Після створення її не змінити.':'The address is made from the title. It cannot be changed after creation.'}</p>
     <div className="as-editorial-cover-editor">
      <h4>{uk?'Обкладинка (необов’язково)':'Cover (optional)'}</h4>
      {form.cover?<><img className="as-editorial-card-cover" src={coverPath(form.cover.id,true)} alt={form.cover.alt[locale]||''}/><button type="button" disabled={!editable||busy} onClick={()=>editField('cover',undefined)}>{uk?'Видалити обкладинку':'Remove cover'}</button></>:null}
      <label className="as-editorial-field"><span>{uk?'Завантажити JPEG, PNG або WebP':'Upload JPEG, PNG or WebP'}</span><input type="file" accept="image/jpeg,image/png,image/webp" disabled={!editable||busy} onChange={async e=>{
       const file=e.target.files?.[0];e.target.value='';if(!file)return;
       setBusy(true);setError('');
       try{
        const data=await prepareEditorialCover(file);
        const cover=await readApiJson<{id:string}>(await fetch('/api/v1/editorial/media',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({data})}));
        editField('cover',{id:cover.id,alt:{uk:'',en:''}});
       }catch(err){setError(err instanceof Error?err.message:String(err));}finally{setBusy(false);}
      }}/></label>
      {form.cover?<div className="as-editorial-field-grid">
       {form.langs.map(lang=><label key={lang} className="as-editorial-field"><span>{isAuthor?(uk?'Що на картинці':'What the picture shows'):'Alt'} ({lang.toUpperCase()})</span><input disabled={!editable||busy} value={form.cover?.alt[lang]||''} onChange={e=>setForm(old=>old.cover?{...old,cover:{...old.cover,alt:{...old.cover.alt,[lang]:e.target.value}}}:old)}/></label>)}
       <label className="as-editorial-field"><span>{uk?'Авторство / джерело':'Credit / source'}</span><input disabled={!editable||busy} value={form.cover.credit||''} onChange={e=>setForm(old=>old.cover?{...old,cover:{...old.cover,credit:e.target.value||undefined}}:old)}/></label>
      </div>:null}
     </div>
     <div className="as-editorial-actions" aria-label={uk?'Мова матеріалу':'Article language'}>
      {(['uk','en'] as const).filter(l=>form.langs.includes(l)||editable).map(l=>{const name=l==='uk'?'🇺🇦 Українська':'🇬🇧 English';return form.langs.includes(l)?
       <button key={l} type="button" aria-pressed={editLocale===l} onClick={()=>setEditLocale(l)}>{name}</button>:
       <button key={l} type="button" disabled={busy} onClick={()=>addLanguage(l)}>+ {name}</button>;})}
      {editable&&form.langs.length>1?<button type="button" disabled={busy} onClick={()=>removeLanguage(editLocale)}>{uk?'Прибрати цю мову':'Remove this language'}</button>:null}
      <button type="button" aria-pressed={preview} onClick={()=>setPreview(x=>!x)}>{preview?(uk?'Редагувати':'Edit'):(uk?'Попередній перегляд':'Preview')}</button>
     </div>
     {preview?<div className="as-editorial-preview-panel" aria-label={uk?'Попередній перегляд':'Preview'}>
      <h2>{editLocale==='uk'?form.titleUk:form.titleEn}</h2><p>{editLocale==='uk'?form.summaryUk:form.summaryEn}</p>
      {form.cover?<figure className="as-editorial-cover"><img src={coverPath(form.cover.id,true)} alt={form.cover.alt[editLocale]}/>{form.cover.credit?<figcaption>{form.cover.credit}</figcaption>:null}</figure>:null}
      <EditorialBody body={editLocale==='uk'?form.bodyUk:form.bodyEn} locale={editLocale} steps={form.kind==='YOGA'&&form.topic!=='breathing'} outside={!!form.authorName.trim()}/>
      {form.kind==='ACADEMY'&&form.quizEnabled?<aside><h3>{editLocale==='uk'?form.questionUk:form.questionEn}</h3><ol>{parseQuizChoices(editLocale==='uk'?form.choicesUk:form.choicesEn).map((answer,i)=><li key={i}>{answer}{i===form.correct?' ✓':''}</li>)}</ol><p>{editLocale==='uk'?form.explanationUk:form.explanationEn}</p></aside>:null}
     </div>:<>
      {editLocale==='uk'?<div>{field('titleUk','Назва')}{field('summaryUk','Короткий опис',true)}
       <EditorialTextEditor key="uk" locale="uk" disabled={!editable||busy} label={form.kind==='YOGA'?'Кроки (через порожній рядок)':'Текст статті (абзаци через порожній рядок)'} value={form.bodyUk} onChange={v=>editField('bodyUk',v)}/>
      </div>:<div>{field('titleEn','Title')}{field('summaryEn','Short description',true)}
       <EditorialTextEditor key="en" locale="en" disabled={!editable||busy} label={form.kind==='YOGA'?'Steps (separate by a blank line)':'Article (paragraphs separated by blank lines)'} value={form.bodyEn} onChange={v=>editField('bodyEn',v)}/>
      </div>}
      {form.kind==='ACADEMY'?<>
       <label className="as-editorial-check"><input type="checkbox" checked={form.quizEnabled} disabled={!editable||busy} onChange={e=>editField('quizEnabled',e.target.checked)}/>{uk?'Додати тест для перевірки знань':'Add a knowledge check'}</label>
       {form.quizEnabled?<>{editLocale==='uk'?<>{field('questionUk','Запитання тесту')}{field('choicesUk','Три варіанти (кожен із нового рядка)',true)}{field('explanationUk','Пояснення відповіді',true)}</>:<>{field('questionEn','Quiz question')}{field('choicesEn','Three choices (one per line)',true)}{field('explanationEn','Answer explanation',true)}</>}
        <label className="as-editorial-field as-editorial-correct"><span>{uk?'Номер правильної відповіді':'Correct answer'}</span><select disabled={!editable||busy} value={form.correct} onChange={e=>editField('correct',Number(e.target.value) as 0|1|2)}><option value={0}>1</option><option value={1}>2</option><option value={2}>3</option></select></label></>:null}
      </>:null}
     </>}
     {error?<p role="alert" className="as-editorial-error">{error}</p>:null}
     {notice?<p role="status" className="as-editorial-success"><CheckCircle2 size={17}/>{notice}</p>:null}
     {dirty&&selected?<p className="as-editorial-hint">{uk?'Є незбережені зміни. Спочатку збережіть матеріал.':'Unsaved changes. Save the material before changing its status.'}</p>:null}
     <div className="as-editorial-actions">
      {editable?<button type="button" disabled={busy} className="as-button as-button-primary" onClick={save}>
       <Save size={17}/>{selected?(selected.status==='PUBLISHED'?(uk?'Оновити публікацію':'Update publication'):(uk?'Зберегти нову редакцію':'Save revision')):(uk?'Створити чернетку':'Create draft')}</button>:null}
      {selected&&(actionByStatus[selected.status]||[]).filter(allowed).map(action=>
       <button key={action} type="button" disabled={busy||dirty} className={'as-button '+(action.startsWith('publish')?'as-button-primary':'as-button-secondary')}
        onClick={()=>advance(action)}>
        {action.startsWith('publish')?<Send size={17}/>:action==='archive'?<Archive size={16}/>:action==='reopen'?<RotateCcw size={16}/>:<ShieldCheck size={16}/>}
        {uk?transitions[action].textUk:transitions[action].textEn}</button>)}
      {selected&&!isAuthor?<button type="button" disabled={busy} onClick={history} className="as-button as-button-secondary"><FileClock size={16}/>{uk?'Історія версій':'Revision history'}</button>:null}
     </div>
     {selected&&revisions.length>0?<div className="as-editorial-history"><h4>{uk?'Журнал змін':'Audit history'}</h4>
      {revisions.map(item=><p key={item.id}>v{item.revision} · {item.action} · {new Date(item.createdAt).toLocaleString(uk?'uk-UA':'en-US')}</p>)}</div>:null}
     <p className="as-editorial-hint">{isAuthor?(uk?'Збереження чернетки нічого не публікує.':'Saving a draft never publishes it.'):uk?'Матеріали редакції публікує лише ADMIN. Автори блогу публікують свої статті самі після першої, яку опублікували ви. Усі кроки записуються в журнал.':'Only ADMIN publishes editorial materials. Blog authors publish their own articles after the first one published by you. Every step is logged.'}</p>
    </div>
   </div>
  </>}
 </section>;
}
