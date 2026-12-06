import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import PortalShell from '../../components/PortalShell';
import {academyPreviewEnabled,readAcademyPreview,ACADEMY_LESSONS_EN,ACADEMY_PREVIEW_SANDBOX} from '../../../lib/academy-preview';
import styles from './Academy.module.css';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Galaxiora Academy — development preview',robots:{index:false,follow:false}};
export default async function AcademyPreviewPage({params}:{params:Promise<{locale:string}>}){
  const {locale}=await params;
  if(!academyPreviewEnabled()||(locale!=='en'&&locale!=='uk'))notFound();
  if(locale==='uk')return <PortalShell locale="uk" languagePath="academy"><article className={styles.page}><h1>Galaxiora Academy</h1><p>Курс готується англійською. Українську версію буде створено після англійської.</p><Link href="/en/academy">English development preview</Link></article></PortalShell>;
  let lesson:Awaited<ReturnType<typeof readAcademyPreview>>|null=null;
  try{lesson=await readAcademyPreview()}catch{/* Fail closed. No paths or internal errors exposed to users. */}
  return <PortalShell locale="en" languagePath="academy"><article className={styles.page}>
    <Link href="/en/partners">← Partnerships</Link>
    <header className={styles.hero}><p className={styles.eyebrow}>GALAXIORA ACADEMY · DEVELOPMENT PREVIEW</p><h1>Foundations of Vedic Astrology</h1><p>Beginner I · Five planned free lessons · English</p><p>Learn to locate, verify and read a chart before interpreting it.</p><p className={styles.notice}>Not published. Enrollment, official assessment and certificates are not yet available.</p></header>
    <div className={styles.layout}>
      <nav aria-label="Course lessons" className={styles.syllabus}><h2>Course outline</h2><ol>{ACADEMY_LESSONS_EN.map((item,i)=><li key={item.id}><span>{String(i+1).padStart(2,'0')}</span><div>{item.status==='review'&&lesson?<a href="#lesson-01">{item.title}</a>:<strong>{item.title}</strong>}<small>{item.status==='review'?'Archived preview — V2 pending':'In preparation'}</small></div></li>)}</ol></nav>
      <section id="lesson-01" className={styles.lesson}><p className={styles.eyebrow}>LESSON 01 · ARCHIVED PREVIEW</p><h2>Your First Birth Chart</h2>
      {lesson?<><p className={styles.notice}>{lesson.voiced} of {lesson.speechCount} speech segments voiced. Historical narration. Voice and teaching sequence revision pending; not a current release candidate. Not published.</p>
        <iframe title="OpenMAIC — Your First Birth Chart" className={styles.player} sandbox={ACADEMY_PREVIEW_SANDBOX} referrerPolicy="no-referrer" allowFullScreen srcDoc={lesson.html}/>
        <div className={styles.actions}><a href="/en/academy/notes">Download practical notes (PDF)</a><Link href="/en/astrology/jyotish">Open birth chart calculator</Link></div>
        <details open className={styles.transcript}><summary>Read the full lesson transcript</summary>{lesson.transcript.map((s,i)=><section key={i}><h3>{i+1}. {s.title}</h3>{s.paragraphs.map((p,j)=><p key={j}>{p}</p>)}</section>)}</details>
        <p>Knowledge checks inside the player are for practice only; they do not count toward certification.</p></>:<p role="status">The reviewed local lesson artifact is missing or has changed. Preview unavailable.</p>}
      </section>
    </div>
  </article></PortalShell>;
}
