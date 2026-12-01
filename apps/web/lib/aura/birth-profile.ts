import {dayCount} from './core.ts';
export function validBirthDate(date:string,today:string){try{return dayCount(date,today)>=0;}catch{return false;}}
export function selectBirthDate(value:unknown,today:string):{date:string;source:'primary'|'single'}|null{
 if(!value||typeof value!=='object')return null;
 const p=value as {profile?:{primaryChartId?:string|null};charts?:{id?:string;date?:string}[];selected?:{id?:string;date?:string}|null;suggestedChartId?:string|null;staleSelectedChart?:boolean};
 if(!Array.isArray(p.charts)||p.staleSelectedChart)return null;
 const primary=p.profile?.primaryChartId;
 const row=primary?p.charts.find(c=>c.id===primary):p.charts.length===1?p.charts[0]:undefined;
 if(!row||typeof row.date!=='string'||!validBirthDate(row.date,today))return null;
 return {date:row.date,source:primary?'primary':'single'};
}
