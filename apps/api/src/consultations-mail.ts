import {academyMailReady,sendAcademyMail} from './academy-mail.ts';
type Event='new'|'answer'|'returned';
const TEXT:Record<Event,Record<'uk'|'en',[string,string]>>={
 new:{uk:['Нове замовлення консультації','У вашому кабінеті експерта є нове замовлення. Прийміть його протягом 24 годин.'],en:['New consultation order','There is a new order in your expert cabinet. Please accept it within 24 hours.']},
 answer:{uk:['Ваша консультація готова','Експерт надіслав відповідь. Вона чекає у вашому кабінеті. Якщо щось не так, напишіть там протягом 3 днів.'],en:['Your consultation is ready','Your expert has sent the answer. It is waiting in your account. If something is wrong, tell us there within 3 days.']},
 returned:{uk:['Експерт не зможе виконати замовлення','На жаль, експерт не зможе підготувати консультацію. Якщо ви її оплатили, ми повернемо гроші на ту саму картку.'],en:['Your expert cannot take this order','Unfortunately, the expert cannot prepare your consultation. If you paid for it, we will return the money to the same card.']}};
/** Best effort. The letter holds no question, name or birth data, only a link to the account. */
export async function notifyConsultation(event:Event,id:string,email:string,locale:string){
 const lang=locale==='uk'?'uk':'en',origin=process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/,'');
 if(!academyMailReady()||!origin||email.endsWith('.invalid'))return;
 const [subject,body]=TEXT[event][lang];
 try{await sendAcademyMail({to:[email],subject:'Galaxiora: '+subject,text:body+'\n\n'+origin+'/'+lang+'/account'},'academy-consult-'+event+'-'+id);}catch{/* The account always shows the current state. */}
}
