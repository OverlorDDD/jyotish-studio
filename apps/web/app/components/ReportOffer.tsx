'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
/** Shown under the free reading only when the report can really be bought. */
export default function ReportOffer({lang}:{lang:'uk'|'en'}){
 const [open,setOpen]=useState(false),uk=lang==='uk';
 useEffect(()=>{const c=new AbortController();fetch('/api/v1/experts/menu',{credentials:'same-origin',signal:c.signal}).then(r=>r.ok?r.json():null).then((d:{report?:boolean}|null)=>{if(d?.report===true)setOpen(true);}).catch(()=>{});return()=>c.abort();},[]);
 return open?<p data-testid="report-offer"><Link className="as-button as-button-secondary" href={'/'+lang+'/report'}>{uk?'Отримати цю карту у PDF з усіма періодами життя':'Get this chart as a PDF with every life period'}</Link></p>:null;
}
