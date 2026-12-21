// Civil dates already belong to the observer's time zone. Never shift them again.
// ICU versions disagree on grammatical case for compound Ukrainian dates.
const names={
 uk:{
  days:['неділя','понеділок','вівторок','середа','четвер','п’ятниця','субота'],
  short:['нд','пн','вт','ср','чт','пт','сб'],
  months:['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня']
 },
 en:{
  days:['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
  short:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],
  months:['January','February','March','April','May','June','July','August','September','October','November','December']
 }
};
export function dayLabel(date:string,l:'uk'|'en',style:'long'|'short'|'weekday'='long'){
 const d=new Date(date+'T12:00:00Z'),i=d.getUTCDay(),n=names[l];
 if(style==='weekday')return n.days[i];
 if(style==='short')return n.short[i]+' '+d.getUTCDate();
 return n.days[i]+(l==='uk'?', ':' ')+d.getUTCDate()+' '+n.months[d.getUTCMonth()];
}
