import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import PortalShell from '../../components/PortalShell';
import {academyPreviewEnabled,readAcademyPreview,ACADEMY_LESSONS_EN,ACADEMY_PREVIEW_SANDBOX} from '../../../lib/academy-preview';
import styles from './Academy.module.css';
import {AcademyStudentPanel} from './AcademyStudentPanel';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Galaxiora Academy — development preview',robots:{index:false,follow:false}};
const futureLevels=['Planetary Strength & Chart Interpretation','Divisional Charts & Planetary Combinations','Timing & Predictive Techniques','Integrated Jyotish Practice'];
export default async function AcademyPreviewPage({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{lesson?:string}>}){
 const {locale}=await params;
 if(!academyPreviewEnabled()||(locale!=='en'&&locale!=='uk'))notFound();
 if(locale==='uk')return <PortalShell locale="uk" languagePath="academy"><article className={styles.page}><h1>Galaxiora Academy</h1><p>Beginner I та його сертифікат безкоштовні. Англійський курс готується до запуску. Наступні рівні будуть платними, ціни буде оголошено після відкриття.</p><Link href="/en/academy">English development preview</Link> · <Link href="/uk/academy/verify">Перевірити сертифікат</Link></article></PortalShell>;
 const requested=(await searchParams).lesson;
 const current=ACADEMY_LESSONS_EN.find(x=>x.id===requested)||ACADEMY_LESSONS_EN[0];
 const index=ACADEMY_LESSONS_EN.indexOf(current);
 let lesson:Awaited<ReturnType<typeof readAcademyPreview>>|null=null;
 try{lesson=await readAcademyPreview(current.id)}catch{/* Fail closed. */}
 return <PortalShell locale="en" languagePath="academy"><article className={styles.page}>
 <div className={styles.actionRow}><Link href="/en/partners">← Partnerships</Link><Link href="/en/academy/verify">Verify certificate</Link></div>
 <header className={styles.hero}><p className={styles.eyebrow}>GALAXIORA ACADEMY · DEVELOPMENT PREVIEW</p><h1>Foundations of Vedic Astrology</h1><p>Beginner I · Five free lessons · English</p><p>Learn to locate, verify and read a chart before interpreting it.</p><p className={styles.notice}>Development-only integration candidate. Certificate issuance requires configured and verified services.</p></header>
 <div className={styles.layout}><nav aria-label="Course lessons" className={styles.syllabus}><h2>Course outline</h2><ol>{ACADEMY_LESSONS_EN.map((item,i)=><li key={item.id}><span>{String(i+1).padStart(2,'0')}</span><div><Link href={'/en/academy?lesson='+item.id} aria-current={item.id===current.id?'page':undefined}>{item.title}</Link><small>Reviewed learning asset</small></div></li>)}</ol><h2>Next levels</h2><ol>{futureLevels.map((title,i)=><li key={title}><span>🔒</span><div><strong>Level {i+2}: {title}</strong><small>Coming soon · Paid</small></div></li>)}</ol><p>Beginner I and its certificate are free. Subsequent levels and their certificates will be paid; pricing announced at launch.</p></nav>
 <section className={styles.lesson}><p className={styles.eyebrow}>LESSON {String(index+1).padStart(2,'0')} · REVIEW CANDIDATE</p><h2>{current.title}</h2>
 {lesson?<><p className={styles.notice}>{lesson.voiced} of {lesson.speechCount} speech segments voiced. Not published.</p><iframe key={current.id} title={'OpenMAIC — '+current.title} className={styles.player} sandbox={ACADEMY_PREVIEW_SANDBOX} referrerPolicy="no-referrer" allowFullScreen srcDoc={lesson.html}/><div className={styles.actions}><a href="/en/academy/notes">Download Level Reference Guide (PDF)</a><Link href="/en/astrology/jyotish">Open birth chart calculator</Link>{index>0&&<Link href={'/en/academy?lesson='+ACADEMY_LESSONS_EN[index-1].id}>Previous lesson</Link>}{index<4&&<Link href={'/en/academy?lesson='+ACADEMY_LESSONS_EN[index+1].id}>Next lesson</Link>}</div><details className={styles.transcript}><summary>Read the full lesson transcript</summary>{lesson.transcript.map((s,i)=><section key={i}><h3>{i+1}. {s.title}</h3>{s.paragraphs.map((p,j)=><p key={j}>{p}</p>)}</section>)}</details><p>Knowledge checks inside the player are practice only; they do not count toward certification.</p></>:<p role="status">The reviewed local lesson artifact is missing or has changed. Preview unavailable.</p>}</section></div>
 <AcademyStudentPanel lessonId={current.id} canMark={!!lesson}/>
 </article></PortalShell>;
}
