export type Offer={kind:string;priceUah:number;priceUsd:number;days:number};
export type PublicExpert={slug:string;nameUk:string;nameEn:string;bioUk:string;bioEn:string;practiceSince:number|null;specialties:string[];languages:string[];offers:Offer[];photo:string|null;
 academy:{id:string;title:string;level:string;year:number}[];diplomas:{title:string;school:string;year:number}[]};
type Pair=readonly [uk:string,en:string];
export const SPECIALTIES:Record<string,Pair>={jyotish:['Джйотіш','Vedic astrology'],western:['Західна астрологія','Western astrology'],relationships:['Стосунки','Relationships'],career:['Робота й покликання','Career'],timing:['Періоди та дати','Timing'],children:['Дитяча карта','Children’s charts']};
export const LANGUAGES:Record<string,Pair>={uk:['українська','Ukrainian'],en:['англійська','English'],pl:['польська','Polish'],de:['німецька','German'],es:['іспанська','Spanish'],fr:['французька','French']};
export const OFFERS:Record<string,{name:Pair;text:Pair}>={
 question:{name:['Одне запитання','One question'],text:['Відповідь за вашою картою на одне конкретне запитання.','An answer from your chart to one specific question.']},
 natal:{name:['Розбір натальної карти','Birth chart reading'],text:['Характер, сильні сторони й головні теми карти.','Character, strengths and the main themes of the chart.']},
 compatibility:{name:['Сумісність двох карт','Compatibility of two charts'],text:['Як дві карти взаємодіють у стосунках.','How two charts interact in a relationship.']},
 year:{name:['Рік наперед','The year ahead'],text:['Періоди й транзити на 12 місяців.','Periods and transits for 12 months.']}};
export const say=(pair:Pair|undefined,uk:boolean)=>pair?pair[uk?0:1]:'';
export const nameOf=(e:{nameUk:string;nameEn:string},uk:boolean)=>uk?e.nameUk:e.nameEn||e.nameUk;
export const bioOf=(e:{bioUk:string;bioEn:string},uk:boolean)=>uk?e.bioUk||e.bioEn:e.bioEn||e.bioUk;
export const daysText=(n:number,uk:boolean)=>uk?'до '+n+(n%10===1&&n%100!==11?' дня':' днів'):n===1?'within 1 day':'within '+n+' days';
