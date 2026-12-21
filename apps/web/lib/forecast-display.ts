import type {HoroLocale,SignInfo} from './horoscope-signs.ts';
import type {PeriodReading} from './horoscope-v3.ts';

const rashiNames=['Mesha','Vrishabha','Mithuna','Karka','Simha','Kanya','Tula','Vrishchika','Dhanu','Makara','Kumbha','Meena'];
export function rashiName(sign:SignInfo,locale:HoroLocale){
 return locale==='uk'?sign.sanskrit:rashiNames[sign.n-1];
}

// The same daily copy is reused on two routes. Only adjust forecast prose,
// never navigation, dates, metadata, events or the underlying API response.
export function dayCopy(text:string,tomorrow:boolean,locale:HoroLocale){
 if(!tomorrow)return text;
 return locale==='uk'
  ?text.replace(/(?<![\p{L}\p{N}])вчора(?![\p{L}\p{N}])/gu,'раніше')
    .replace(/(?<![\p{L}\p{N}])([Сс])ьогодні(?![\p{L}\p{N}])/gu,
    (_,initial)=>initial==='С'?'Завтра':'завтра')
  :text.replace(/\byesterday\b/g,'before')
    .replace(/\b[Tt]oday\b/g,word=>word==='Today'?'Tomorrow':'tomorrow');
}

// Keep the API's published shortlist. Only compare the dates still available
// and show the actual score even when the highest one is modest.
export function upcomingChoices(period:PeriodReading,today:string){
 return (['love','work','money'] as const).flatMap(area=>{
  const options=period.list.filter(day=>day.date>=today &&
   period.bestFor[area].includes(day.date) && !day.chandrashtama &&
   !period.careful.includes(day.date) && Number.isInteger(day.ratings[area]) &&
   day.ratings[area]>=1 && day.ratings[area]<=5);
  options.sort((a,b)=>b.ratings[area]-a.ratings[area]||a.date.localeCompare(b.date));
  const day=options[0];
  return day?[{area,date:day.date,score:day.ratings[area],theme:day.theme}]:[];
 });
}

// Headlines also appear under dated rows later in the seven-day view.
export function calendarHeadline(text:string,locale:HoroLocale){
 return locale==='uk'?text.replace(/(?<![\p{L}\p{N}])сьогодні(?![\p{L}\p{N}])/gu,'цього дня')
  :text.replace(/\btoday\b/g,'that day');
}
