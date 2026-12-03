'use client';
import {useRef,useState} from 'react';
import type {PortalLocale} from '../../../../lib/brand';

export default function CopyEmbed({locale,label,code}:{locale:PortalLocale;label:string;code:string}){
 const field=useRef<HTMLTextAreaElement>(null);
 const [result,setResult]=useState('');
 const uk=locale==='uk';
 async function copy(){
  try{await navigator.clipboard.writeText(code);setResult(uk?'Скопійовано':'Copied');}
  catch{
   field.current?.focus();field.current?.select();
   setResult(uk?'Код виділено. Скопіюйте його через меню браузера.':'Code selected. Use your browser’s Copy command.');
  }
 }
 return <div><label htmlFor="breathing-embed-code">{label}</label>
  <textarea id="breathing-embed-code" ref={field} rows={4} value={code} readOnly spellCheck={false}/>
  <button type="button" className="as-button as-button-primary" onClick={()=>void copy()}>{uk?'Скопіювати код':'Copy embed code'}</button>
  <span role="status" aria-live="polite">{result}</span>
 </div>;
}
