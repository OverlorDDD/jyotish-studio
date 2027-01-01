'use client';
import {useRef,useState} from 'react';
import {safeEditorialHref} from '../../lib/editorial-format';
import type {Locale} from '../../lib/editorial-public';
export default function EditorialTextEditor({locale,label,value,onChange,disabled,limit=120000,plain=false}:{limit?:number;/** Words instead of H2 and H3. */plain?:boolean;locale:Locale;label:string;value:string;onChange:(v:string)=>void;disabled:boolean}){
 const uk=locale==='uk',ref=useRef<HTMLTextAreaElement>(null);
 const [link,setLink]=useState<{start:number;end:number;label:string;url:string}|null>(null);
 const [error,setError]=useState('');
 const selected=()=>{const el=ref.current;return {start:el?.selectionStart??0,end:el?.selectionEnd??0};};
 function replace(start:number,end:number,insert:string){
  onChange(value.slice(0,start)+insert+value.slice(end));
  requestAnimationFrame(()=>{ref.current?.focus();ref.current?.setSelectionRange(start+insert.length,start+insert.length);});
 }
 function wrap(mark:string,placeholder:string){
  const {start,end}=selected();replace(start,end,mark+(value.slice(start,end)||placeholder)+mark);
 }
 function linePrefix(prefix:string){
  const {start,end}=selected(),first=value.lastIndexOf('\n',Math.max(0,start)-1)+1;
  const next=value.indexOf('\n',end),last=next===-1?value.length:next;
  replace(first,last,value.slice(first,last).split('\n').map(line=>prefix+line).join('\n'));
 }
 return <div className="as-editorial-field">
  <label><span>{label}</span><textarea ref={ref} rows={13} value={value} disabled={disabled} onChange={e=>onChange(e.target.value)}/></label>
  <div className="as-editorial-toolbar" role="toolbar" aria-label={uk?'Форматування':'Formatting'}>
   {[
    [plain?(uk?'Підзаголовок':'Heading'):'H2',()=>linePrefix('## ')],...(plain?[]:[['H3',()=>linePrefix('### ')] as const]),
    [uk?'Жирний':'Bold',()=>wrap('**',uk?'текст':'text')],
    [uk?'Курсив':'Italic',()=>wrap('*',uk?'текст':'text')],
    [uk?'Список':'List',()=>linePrefix('- ')],['1. 2. 3.',()=>linePrefix('1. ')],
    [uk?'Цитата':'Quote',()=>linePrefix('> ')],
    [uk?'Посилання':'Link',()=>{const {start,end}=selected();setLink({start,end,label:value.slice(start,end),url:''});setError('');}]
   ].map(([name,fn])=><button key={String(name)} type="button" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={fn as ()=>void}>{String(name)}</button>)}
  </div>
  {link&&!disabled?<div className="as-editorial-link-form">
   <label>{uk?'Текст посилання':'Link text'}<input value={link.label} onChange={e=>setLink({...link,label:e.target.value})}/></label>
   <label>URL<input value={link.url} placeholder="https://…" onChange={e=>setLink({...link,url:e.target.value})}/></label>
   <button type="button" onClick={()=>{
    const href=safeEditorialHref(link.url.trim());
    if(!href||/[\[\]\n]/.test(link.label)||/[()]/.test(href)){setError(uk?'Введіть коректну адресу HTTP(S) або внутрішній шлях.':'Use a valid HTTP(S) address or internal path.');return;}
    replace(link.start,link.end,'['+(link.label.trim()||href)+']('+href+')');setLink(null);setError('');
   }}>{uk?'Вставити':'Insert'}</button><button type="button" onClick={()=>setLink(null)}>{uk?'Скасувати':'Cancel'}</button>
   {error?<p role="alert">{error}</p>:null}
  </div>:null}
  <small>{uk?'Посилання URL стають клікабельними автоматично. Символів: ':'URLs become clickable automatically. Characters: '}{value.length.toLocaleString()} / {limit===120000?'120 000':limit.toLocaleString(uk?'uk-UA':'en-US')}</small>
 </div>;
}
