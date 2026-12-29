'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import styles from './BookReading.module.css';
type Tier='strong'|'mixed'|'hard';
type Row=[string,string];
type Area={open:boolean;house:number;title:string;about:string;tier:Tier;lead:string;given:number;unfold?:number;paragraphs:string[];drive?:string;join?:{kind:string;label:string;text:string};advice?:string;timing?:string;links?:string[];evidence:Row[]};
type Point={title:string;text:string;evidence:string};
type Period={dates:string;age?:string;current?:boolean;past?:boolean;title:string;tier:Tier;text:string;evidence:string};
type Deep={title:string;about:string;tier:Tier;lead:string;root:string;thread:string;giftTitle:string;gifts:{name:string;text:string;evidence:string}[];debtTitle:string;debts:{name:string;text:string;evidence:string}[];holdTitle:string;hold:string[];askTitle:string;ask:string[];evidence:Row[]};
type Rest={deep:Deep|null;forcesTitle:string;forcesLead:string;forces:{name:string;tier:Tier|null;text:string;where:string;evidence:string}[];pairsTitle:string;pairsLead:string;pairs:{title:string;gift:string;price:string;evidence:string}[];
 linksTitle:string;linksLead:string;twins:{areas:string[];text:string}[];hub:{title:string;from:string[];text:string}|null;hubLabel:string;hubFrom:string;
 chartsTitle:string;chartsLead:string;charts:{id:string;name:string;title:string;about:string;tier:Tier|null;text:string;helps:string;evidence:string}[];yogasTitle:string;yogasLead:string;yogas:Point[];
 periodsTitle:string;periodsLead:string;periods:Period[];minorTitle:string;minor:Period[];balanceTitle:string;balanceLead:string;plusTitle:string;minusTitle:string;clashesTitle:string;pluses:Point[];minuses:Point[];contradictions:Point[]};
export type BookUI={version:string;language:'uk'|'en';access:'free'|'full';offer:boolean;words:{why:string;given:string;unfold:string;advice:string;links:string;timing:string;now:string;gift:string;price:string;tier:Record<Tier,string>};
 labels:{areas:string;now:string;until:string};brief:{title:string;theme:string;plusTitle:string;minusTitle:string;plus:string[];minus:string[];clashTitle:string;clash:{title:string;text:string}|null};now:Period|null;areas:Area[];locked:string[];rest:Rest|null};
export type BookBirth={date:string;time:string;timeZone:string;latitude:number;longitude:number;place?:string};
export function isBook(x:unknown):x is BookUI{const b=x as BookUI|null|undefined;return !!b&&b.version==='book-1'&&Array.isArray(b.areas)&&b.areas.length===12&&!!b.brief&&!!b.words;}
const Tag=({tier,book}:{tier:Tier|null;book:BookUI})=>tier?<span className={styles.tag} data-tier={tier}>{book.words.tier[tier]}</span>:null;
const Scale=({label,value}:{label:string;value:number})=><span className={styles.scale}>{label}<span role="img" aria-label={value+" / 5"}>{[1,2,3,4,5].map(i=><i key={i} data-on={i<=value||undefined}/>)}</span></span>;
function Why({title,rows}:{title:string;rows:Row[]|string}){return <details className={styles.why}><summary>{title}</summary>{typeof rows==='string'?<p>{rows}</p>:<dl>{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}</details>;}
function AreaCard({a,book}:{a:Area;book:BookUI}){const w=book.words;return <article className={styles.area} data-tier={a.tier} data-testid={'book-area-'+a.house}>
 <header><h3>{a.title}</h3><Tag tier={a.tier} book={book}/></header><p className={styles.about}>{a.about}</p>
 <p className={styles.scales}><Scale label={w.given} value={a.given}/>{a.unfold!==undefined&&<Scale label={w.unfold} value={a.unfold}/>}</p>
 <p className={styles.lead}>{a.lead}</p>{a.paragraphs.map((x,i)=><p key={i}>{x}</p>)}
 {a.open&&<>{a.drive&&<p>{a.drive}</p>}{a.join&&<p className={styles.join}><strong>{a.join.label}.</strong> {a.join.text}</p>}{a.advice&&<p className={styles.advice}><strong>{w.advice}.</strong> {a.advice}</p>}
  {a.timing&&<p><strong>{w.timing}.</strong> {a.timing}</p>}{!!a.links?.length&&<p className={styles.about}>{w.links}: {a.links.join(', ')}.</p>}</>}
 <Why title={w.why} rows={a.evidence}/></article>;}
function Part({title,lead,id,children}:{title:string;lead?:string;id:string;children:React.ReactNode}){return <details className={styles.part} data-testid={'book-part-'+id}><summary><h3>{title}</h3></summary>{lead&&<p className={styles.about}>{lead}</p>}{children}</details>;}
function Times({rows,book}:{rows:Period[];book:BookUI}){return <ol className={styles.times}>{rows.map(p=><li key={p.dates} data-current={p.current||undefined} data-past={p.past||undefined}><p><span>{p.dates}{p.age?' · '+p.age:''}{p.current?' · '+book.words.now:''}</span><strong>{p.title}</strong></p>{p.text&&<p>{p.text}</p>}</li>)}</ol>;}
function Points({title,rows,why}:{title:string;rows:Point[];why:string}){return rows.length?<section><h4>{title}</h4><ul className={styles.points}>{rows.map((x,i)=><li key={i}><strong>{x.title}</strong><p>{x.text}</p>{x.evidence&&<Why title={why} rows={x.evidence}/>}</li>)}</ul></section>:null;}

/** The reading on the chart page. The server decides what is inside: a guest's browser gets no paid text at all. */
export default function BookReading({book,lang,birth,minutesUncertain=false}:{book:BookUI;lang:'uk'|'en';birth?:BookBirth|null;minutesUncertain?:boolean}){
 const uk=lang==='uk',w=book.words,b=book.brief,r=book.rest,[busy,setBusy]=useState(''),[error,setError]=useState(''),[ready,setReady]=useState(false);
 useEffect(()=>setReady(true),[]);
 async function pdf(l:'uk'|'en'){if(!birth)return;setBusy(l);setError('');
  try{const x=await fetch('/api/v1/natal-report',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({...birth,lang:l,minutesUncertain})});if(!x.ok)throw Error(String(x.status));
   const url=URL.createObjectURL(await x.blob()),a=document.createElement('a');a.href=url;a.download='galaxiora-natal-'+l+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
  catch(e){const s=(e as Error).message;setError(s==='401'?(uk?'Увійдіть в акаунт і спробуйте ще раз.':'Sign in and try again.'):s==='429'?(uk?'Забагато звітів за годину. Спробуйте пізніше.':'Too many reports this hour. Try again later.'):(uk?'Не вдалося створити PDF. Спробуйте за хвилину.':'We could not create the PDF. Try again in a minute.'));}finally{setBusy('');}}
 return <section className={styles.root} data-testid="book" data-access={book.access} aria-label={uk?'Трактування карти':'Chart reading'}>
  <h2>{uk?'Трактування вашої карти':'Your chart reading'}</h2>
  {minutesUncertain&&<p className={styles.note} role="note">{uk?'Ви позначили, що не знаєте точного часу народження. Ми не враховуємо D60, а висновки про дім, роботу й стосунки сприймайте як попередні.':'You marked that you do not know your exact birth time. We leave D60 out; treat conclusions about home, work and relationships as provisional.'}</p>}
  {book.access==='full'&&birth&&<div className={styles.pdf} data-testid="book-pdf"><p>{uk?'Вам відкрито повну версію. Її можна зберегти як книгу.':'The full version is open for you. You can keep it as a book.'}</p>
   {(['uk','en'] as const).map(l=><button key={l} type="button" className={'as-button '+(l===lang?'as-button-primary':'as-button-secondary')} disabled={!ready||busy!==''} onClick={()=>void pdf(l)}>{busy===l?(uk?'Створюємо…':'Creating…'):l==='uk'?(uk?'PDF українською':'PDF in Ukrainian'):(uk?'PDF англійською':'PDF in English')}</button>)}{error&&<p role="alert">{error}</p>}</div>}
  <section className={styles.brief} data-testid="book-brief"><h3>{b.title}</h3><p className={styles.lead}>{b.theme}</p>
   <div>{([['plus',b.plusTitle,b.plus],['minus',b.minusTitle,b.minus]] as const).map(([k,t,rows])=>rows.length?<section key={k} data-kind={k}><h4>{t}</h4><ul>{rows.map(x=><li key={x}>{x}</li>)}</ul></section>:null)}</div>
   {b.clash&&<p><strong>{b.clashTitle}: {b.clash.title}.</strong> {b.clash.text}</p>}</section>
  {book.now&&<section className={styles.now} data-testid="book-now"><h3>{book.labels.now}: {book.now.title}</h3><p className={styles.about}>{book.now.dates}</p><p>{book.now.text}</p><Why title={w.why} rows={book.now.evidence}/></section>}
  <h2 className={styles.heading}>{book.labels.areas}</h2>
  {book.areas.map(a=><AreaCard key={a.house} a={a} book={book}/>)}
  {r&&<>{r.deep&&<section className={styles.deep} data-testid="book-deep"><header><h2>{r.deep.title}</h2><Tag tier={r.deep.tier} book={book}/></header><p className={styles.about}>{r.deep.about}</p><p className={styles.lead}>{r.deep.lead}</p><p>{r.deep.root}</p><p>{r.deep.thread}</p>
    <div>{([['plus',r.deep.giftTitle,r.deep.gifts],['minus',r.deep.debtTitle,r.deep.debts]] as const).map(([k,t,rows])=>rows.length?<section key={k} data-kind={k}><h3>{t}</h3><ul className={styles.points}>{rows.map(x=><li key={x.name}><strong>{x.name}</strong><p>{x.text}</p><Why title={w.why} rows={x.evidence}/></li>)}</ul></section>:null)}</div>
    {([[r.deep.holdTitle,r.deep.hold],[r.deep.askTitle,r.deep.ask]] as const).map(([t,x])=>x.length?<p key={t} className={styles.join}><strong>{t}.</strong> {x.join(', ')}.</p>:null)}<Why title={w.why} rows={r.deep.evidence}/></section>}
   <Part id="forces" title={r.forcesTitle}>{r.forces.map(f=><article key={f.name} className={styles.item}><header><h4>{f.name}</h4><Tag tier={f.tier} book={book}/></header><p>{f.text}</p><p className={styles.about}>{f.where}</p><Why title={w.why} rows={f.evidence}/></article>)}</Part>
   {!!r.pairs.length&&<Part id="pairs" title={r.pairsTitle} lead={r.pairsLead}>{r.pairs.map(p=><article key={p.title} className={styles.item}><h4>{p.title}</h4><p><strong>{w.gift}.</strong> {p.gift}</p><p><strong>{w.price}.</strong> {p.price}</p><Why title={w.why} rows={p.evidence}/></article>)}</Part>}
   {(!!r.twins.length||r.hub)&&<Part id="links" title={r.linksTitle} lead={r.linksLead}>{r.hub&&<article className={styles.item}><h4>{r.hubLabel}: {r.hub.title}</h4><p>{r.hub.text}</p><p className={styles.about}>{r.hubFrom}: {r.hub.from.join(', ')}.</p></article>}{r.twins.map(x=><article key={x.areas.join()} className={styles.item}><h4>{x.areas.join(' + ')}</h4><p>{x.text}</p></article>)}</Part>}
   <Part id="charts" title={r.chartsTitle} lead={r.chartsLead}>{r.charts.map(c=><article key={c.id} className={styles.item}><header><h4>{c.title}</h4><Tag tier={c.tier} book={book}/></header><p className={styles.about}>{c.about}</p><p>{c.text}</p>{c.helps&&<p>{c.helps}</p>}<Why title={w.why} rows={c.name+'. '+c.evidence}/></article>)}</Part>
   {!!r.yogas.length&&<Part id="yogas" title={r.yogasTitle} lead={r.yogasLead}><Points title="" rows={r.yogas} why={w.why}/></Part>}
   <Part id="periods" title={r.periodsTitle} lead={r.periodsLead}><Times rows={r.periods} book={book}/><h4>{r.minorTitle}</h4><Times rows={r.minor} book={book}/></Part>
   <Part id="balance" title={r.balanceTitle} lead={r.balanceLead}><Points title={r.plusTitle} rows={r.pluses} why={w.why}/><Points title={r.minusTitle} rows={r.minuses} why={w.why}/><Points title={r.clashesTitle} rows={r.contradictions} why={w.why}/></Part></>}
  {book.offer&&!!book.locked.length&&<section className={styles.offer} data-testid="book-offer"><h3>{uk?'Що ще є в повній версії':'What the full version adds'}</h3><ul>{book.locked.map(x=><li key={x}>{x}</li>)}</ul><Link className="as-button as-button-primary" href={'/'+lang+'/report'}>{uk?'Відкрити повну версію':'Open the full version'}</Link></section>}
  <p className={styles.note}>{uk?'Текст складено за правилами класичного Джйотіш. Він описує схильності, а не гарантує подій.':'The text follows the rules of classical Jyotish. It describes tendencies, not guaranteed events.'}</p>
 </section>;
}
