/** The default city of each language, and its day for the first server render:
 * a visitor and a crawler see today's tithi and hours at once instead of «Finding your city…». */
import type {PortalLocale} from './brand';
import {cityCivilDate,cityDayMatches,type CityDay} from './panchanga-city-day';
export const DEFAULT_PANCHANGA_CITY={uk:{place:'Київ',latitude:'50.4501',longitude:'30.5234',timeZone:'Europe/Kyiv'},
 en:{place:'New Delhi',latitude:'28.6139',longitude:'77.2090',timeZone:'Asia/Kolkata'}} as const;
/** Null on any failure or delay: the page then calculates in the browser as before. */
export async function fetchDefaultDay(locale:PortalLocale,at:number):Promise<CityDay|null>{
 const {timeZone,latitude,longitude}=DEFAULT_PANCHANGA_CITY[locale],date=cityCivilDate(new Date(at),timeZone);
 const origin=process.env.INTERNAL_API_ORIGIN||'http://127.0.0.1:4000';
 try{
  const response=await fetch(origin+'/api/v1/panchanga/day?'+new URLSearchParams({date,zone:timeZone,latitude,longitude}),
   {next:{revalidate:86400},signal:AbortSignal.timeout(3000)});
  if(!response.ok)return null;
  const day:unknown=await response.json();
  return cityDayMatches(day,date,{timeZone,latitude:Number(latitude),longitude:Number(longitude)})?day:null;
 }catch{return null;}
}
