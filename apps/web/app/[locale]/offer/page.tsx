import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import PortalShell from '../../components/PortalShell';
import {isPortalLocale} from '../../../lib/brand';
import {readShopCatalog} from '../../../lib/billing-server';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Purchase Terms | Galaxiora',robots:{index:false,follow:true}};
/** Any change of meaning here needs a new TERMS_VERSION in apps/api/src/billing-domain.ts. */
export default async function OfferPage({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();
 const catalog=await readShopCatalog();if(!catalog)notFound();
 const uk=locale==='uk',s=catalog.seller,gap=uk?'[заповнити перед запуском]':'[to be completed before launch]';
 const sections:[string,string[]][]=uk?[
  ['Що ви купуєте',['Доступ до обраного онлайн-курсу Galaxiora Academy у вашому акаунті: 5 уроків, вправи, довідник у PDF, іспит і електронний диплом після складеного іспиту. Мова уроків вказана на сторінці курсу.','Доступ не має кінцевої дати й діє, поки працює Galaxiora Academy. Якщо ми закриватимемо школу, попередимо листом щонайменше за 60 днів.']],
  ['Ціна й оплата',['Ціна вказана на сторінці курсу до оплати. Платіж приймає банк на своїй сторінці, номера вашої картки ми не бачимо й не зберігаємо.','Договір укладено, коли ви прийняли ці умови й банк підтвердив оплату. Курс відкривається після підтвердження, зазвичай протягом хвилини.']],
  ['Повернення грошей',['Напишіть нам протягом 14 днів після оплати. Якщо завершено не більше одного уроку, повернемо всю суму на ту саму картку протягом 10 робочих днів. Після повернення доступ закривається.','Якщо курс не відкривається або не відповідає опису й ми не виправимо це за 7 днів, повернемо гроші незалежно від кількості уроків. Ваші права за законом ці умови не обмежують.']],
  ['Диплом',['Диплом підтверджує, що ви склали іспит Galaxiora Academy. Це не державний документ про освіту.']],
  ['PDF-звіт натальної карти',['Звіт створюється автоматично з карти, яку ви зберегли у своєму акаунті. Після оплати ви можете завантажувати звіти для всіх карт свого акаунта без обмеження в часі.','Якщо звіт вам не підійшов, напишіть нам протягом 14 днів після оплати, і ми повернемо гроші. Після повернення доступ до звітів закривається.']],
  ['Чого курс не обіцяє',['Астрологія є традиційною системою тлумачення. Матеріали не замінюють лікаря, юриста чи фінансового консультанта, і ми не обіцяємо заробітку після навчання.']],
  ['Консультації експертів',['Консультацію надає експерт, чиє ім’я вказано в замовленні. Galaxiora приймає замовлення й оплату від імені експерта та передає йому ваше запитання і дані народження.','Експерт приймає замовлення протягом 24 годин і надсилає відповідь у строк, указаний на його сторінці. Якщо строк порушено, ви можете скасувати замовлення в кабінеті, і ми повернемо всю суму.','Після відповіді ви маєте 3 дні, щоб повідомити про проблему. Ми розглянемо її разом з експертом: він доопрацює відповідь або ми повернемо гроші. Без повідомлення замовлення вважається виконаним.','Консультації доступні з 18 років. Вони не містять медичних, юридичних чи фінансових порад.']],
  ['Правила користування',['Доступ призначений для однієї людини. Не публікуйте й не перепродуйте уроки, довідники та іспитові запитання.']]
 ]:[
  ['What you buy',['Access in your account to the selected Galaxiora Academy online course: 5 lessons, practice, a PDF guide, an exam and an electronic diploma after you pass. The course page states the lesson language.','Access has no end date and lasts while Galaxiora Academy operates. If we ever close the school, we will email you at least 60 days in advance.']],
  ['Price and payment',['The price is shown on the course page before you pay. The bank takes the payment on its own page; we never see or store your card number.','The contract is made when you have accepted these terms and the bank has confirmed the payment. The course opens after confirmation, usually within a minute.']],
  ['Refunds',['Write to us within 14 days of payment. If you have completed no more than one lesson, we return the full amount to the same card within 10 business days. Access closes after a refund.','If a course does not open or does not match its description and we cannot fix it within 7 days, we refund you regardless of lessons completed. These terms do not limit your statutory rights.']],
  ['Diploma',['The diploma confirms that you passed a Galaxiora Academy exam. It is not a state education document.']],
  ['PDF birth chart report',['The report is created automatically from a chart saved in your account. After payment you can download reports for every chart in your account, with no time limit.','If the report is not right for you, write to us within 14 days of payment and we will refund you. Access to reports closes after a refund.']],
  ['What the course does not promise',['Astrology is a traditional system of interpretation. The materials do not replace a doctor, lawyer or financial adviser, and we do not promise earnings after the course.']],
  ['Expert consultations',['The consultation is provided by the expert named in your order. Galaxiora takes the order and payment on the expert’s behalf and passes your question and birth details to them.','The expert accepts within 24 hours and answers within the time stated on their page. If they are late, you can cancel in your account and we return the full amount.','After the answer you have 3 days to report a problem. We review it with the expert, who corrects the answer, or we refund you. Without a report the order counts as completed.','Consultations are for people aged 18 and over. They contain no medical, legal or financial advice.']],
  ['Rules of use',['Access is for one person. Do not publish or resell lessons, guides or exam questions.']]
 ];
 return <PortalShell locale={locale} languagePath="offer"><article className="as-subpage" style={{maxWidth:850,margin:'0 auto'}}>
  <h1>{uk?'Умови купівлі (публічна оферта)':'Purchase terms (public offer)'}</h1>
  <p>{uk?'Редакція від ':'Version of '}{catalog.termsVersion}</p>
  {sections.map(([title,items])=><section key={title}><h2>{title}</h2>{items.map(x=><p key={x}>{x}</p>)}</section>)}
  <h2>{uk?'Продавець':'Seller'}</h2>
  <p>{s.name||gap}<br/>{uk?'Податковий номер: ':'Tax number: '}{s.taxId||gap}<br/>{s.address||gap}<br/>{s.email?<a href={'mailto:'+s.email}>{s.email}</a>:gap}</p>
  <p><Link href={'/'+locale+'/courses'}>{uk?'До курсів':'Back to courses'}</Link> · <Link href={'/'+locale+'/privacy'}>{uk?'Політика конфіденційності':'Privacy Notice'}</Link></p>
 </article></PortalShell>;
}
