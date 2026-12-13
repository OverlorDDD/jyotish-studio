import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import PortalShell from '../../components/PortalShell';
import {academyPreviewEnabled,academyProductionEnabled,academyMediaUrl,academyCourseLanguage,academyLessonHref,ACADEMY_LANGUAGES,readAcademyPreview,ACADEMY_LESSONS_EN} from '../../../lib/academy-preview';
import {indexRobots,publicSiteOrigin} from '../../../lib/site-indexing';
import styles from './Academy.module.css';
import {AcademyStudentPanel,AcademyInterest} from './AcademyStudentPanel';
import {AcademyPrivateLevel,AcademyLevelIIEntry,AcademyPrivateEntry} from './AcademyPrivateLevel';
import {courseLessonIds} from '../../../lib/academy-learning';
export const dynamic='force-dynamic';
const futureLevels=[['Planetary Strength & Chart Interpretation','Сила планет та інтерпретація карти'],['Divisional Charts & Planetary Combinations','Дробові карти та планетні комбінації'],['Timing & Predictive Techniques','Періоди та прогностичні методи'],['Integrated Jyotish Practice','Комплексна практика Джйотіш']];
const ukTitles=['Твоя перша натальна карта','Мова Джйотіш: знаки та грахи','Лагна та дванадцять будинків','Місяць та накшатри','Читаємо свою першу карту'];
export async function generateMetadata({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{language?:string;lesson?:string;course?:string}>}):Promise<Metadata>{
 const {locale}=await params,query=await searchParams,uk=locale==='uk',base=publicSiteOrigin()||'https://galaxiora.com';
 return {title:uk?'Galaxiora Academy — безкоштовний курс Джйотіш':'Galaxiora Academy — Free Vedic Astrology Course',description:uk?'П’ять уроків англійською, практичний довідник, іспит та безкоштовний сертифікат Beginner I.':'Five English lessons, a reference guide, final assessment and free Beginner I certificate.',robots:indexRobots(academyProductionEnabled()&&!query.language&&!query.lesson&&!query.course),alternates:{canonical:base+'/'+locale+'/academy',languages:{en:base+'/en/academy',uk:base+'/uk/academy','x-default':base+'/en/academy'}}};
}
export default async function AcademyPage({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{language?:string;lesson?:string;course?:string}>}){
 const {locale}=await params;if(!academyPreviewEnabled()||(locale!=='en'&&locale!=='uk'))notFound();
 const uk=locale==='uk',production=academyProductionEnabled(),query=await searchParams,language=academyCourseLanguage(query.language);
 if(query.course==='beginner-ii'||query.course==='practitioner-iii'||query.course==='timing-iv'){
  const ids=courseLessonIds(query.course);
  if(query.lesson&&(!language||!ids.some(id=>id===query.lesson)))notFound();
  return <PortalShell locale={locale} languagePath="academy"><AcademyPrivateLevel key={query.course+'-'+(query.lesson||'catalog')} locale={locale} lessonId={query.lesson} course={query.course}/></PortalShell>;
 }
 if(query.course!==undefined&&query.course!=='beginner-i')notFound();
 const current=ACADEMY_LESSONS_EN.find(x=>x.id===query.lesson)||(!query.lesson?ACADEMY_LESSONS_EN[0]:null);
 if(query.lesson&&(!current||!language))notFound();
 const index=current?ACADEMY_LESSONS_EN.indexOf(current):0;
 let lesson:Awaited<ReturnType<typeof readAcademyPreview>>|null=null;
 if(language&&current)try{lesson=await readAcademyPreview(current.id)}catch{/* Do not display or mark a corrupt/missing lesson. */}
 const path='/'+locale+'/academy';
 const title=uk?'Основи ведичної астрології':'Foundations of Vedic Astrology';
 return <PortalShell locale={locale} languagePath="academy"><article className={styles.page}>
 <div className={styles.actionRow}><Link href={'/'+locale+'/partners'}>{uk?'← Партнери':'← Partnerships'}</Link><Link href={path+'/verify'}>{uk?'Перевірити сертифікат':'Verify certificate'}</Link></div>
 <header className={styles.hero}><p className={styles.eyebrow}>GALAXIORA ACADEMY · BEGINNER I</p><h1>{title}</h1><p>{uk?'5 уроків · безкоштовний курс і сертифікат':'5 lessons · Free course and certificate'}</p><p>{uk?'Навчіться перевіряти й читати натальну карту перед її інтерпретацією.':'Learn to locate, verify and read a birth chart before interpreting it.'}</p>{!production&&<p className={styles.notice}>Development preview · Not published</p>}
 <h2>{uk?'Мова навчання':'Course language'}</h2><div className={styles.languageGrid}>{ACADEMY_LANGUAGES.map(l=>l.available?<Link key={l.id} href={academyLessonHref(locale,ACADEMY_LESSONS_EN[0].id)} aria-current={language===l.id?'true':undefined} className={styles.languageOption}>{l.label}<small>{uk?'Доступно':'Available'}</small></Link>:<div key={l.id} aria-disabled="true" className={styles.languageOption}><span>{l.label} · 🔒</span><small>{uk?'Незабаром':'Coming soon'}</small></div>)}</div><p>{uk?'Мова сайту не змінює мову уроків. Наразі презентації, озвучення, довідник та іспит англійською.':'The site language is separate from the course language. Lessons, narration, guide and exam are currently in English.'}</p>
 </header>
 <AcademyStudentPanel key={language&&current?current.id:'catalog'} lessonId={language?current?.id:undefined} canMark={!!lesson} locale={locale}
 outline={ACADEMY_LESSONS_EN.map((item,i)=>({id:item.id,title:uk?ukTitles[i]:item.title}))}
 frame={lesson&&current?{title:'OpenMAIC — '+current.title,tracked:production&&process.env.ACADEMY_PROGRESS_MEDIA_ENABLED==='1',...(production?{src:academyMediaUrl(current.file,process.env.ACADEMY_PROGRESS_MEDIA_ENABLED==='1')}:{srcDoc:lesson.html})}:undefined}
 future={<><h2>{uk?'Наступні рівні':'Next levels'}</h2><ol><AcademyLevelIIEntry locale={locale}/><AcademyPrivateEntry locale={locale} course="practitioner-iii"/><AcademyPrivateEntry locale={locale} course="timing-iv"/>{futureLevels.slice(3).map((titles,i)=><li key={titles[0]}><span aria-hidden="true">🔒</span><div><strong>Level {i+5}: {titles[uk?1:0]}</strong><small>{uk?'Coming soon · Платний':'Coming soon · Paid'}</small></div></li>)}</ol><p>{uk?'Beginner I та його сертифікат безкоштовні. Наступні рівні та їхні сертифікати будуть платними. Ціни оголосимо після відкриття.':'Beginner I and its certificate are free. Subsequent levels and their certificates will be paid; pricing announced at launch.'}</p><AcademyInterest locale={locale}/></>}
 resources={lesson?<><div className={styles.actions}><a href={path+'/notes'}>{uk?'Завантажити довідник (EN, PDF)':'Download Level Reference Guide (PDF)'}</a><Link href={'/'+locale+'/astrology/jyotish'}>{uk?'Відкрити натальну карту':'Open birth chart calculator'}</Link></div><details className={styles.transcript} lang="en"><summary>Read the full lesson transcript</summary>{lesson.transcript.map((s,i)=><section key={i}><h3>{i+1}. {s.title}</h3>{s.paragraphs.map((p,j)=><p key={j}>{p}</p>)}</section>)}</details></>:null}>
 {!language?<><h2>{uk?'Від першої карти до самостійного читання':'From your first chart to independent reading'}</h2><p>{uk?'П’ять послідовних занять, інтерактивні вправи, довідник та фінальний іспит з прохідним балом 80%.':'Five progressive lessons, interactive practice, reference guide and a final assessment with an 80% passing score.'}</p></>:current?<><p className={styles.eyebrow}>LESSON {String(index+1).padStart(2,'0')} · ENGLISH</p><h2 lang="en">{current.title}</h2>{!lesson&&<p role="status">{uk?'Матеріал тимчасово недоступний.':'The reviewed lesson is temporarily unavailable.'}</p>}</>:null}
 </AcademyStudentPanel>
 </article></PortalShell>;
}
