/** One quiet invitation to the free course, at the end of every page. */
import Link from 'next/link';
export default function CourseStrip({locale}:{locale:'uk'|'en'}){
 const uk=locale==='uk';
 return <aside className="gx-course" aria-label={uk?'Курси Galaxiora':'Galaxiora courses'} data-testid="course-strip">
  <p><b>{uk?'Навчіться читати натальну карту самі.':'Learn to read a birth chart yourself.'}</b> {uk?'П’ять безкоштовних уроків англійською та сертифікат.':'Five free lessons and a certificate.'}</p>
  <Link href={'/'+locale+'/academy'}>{uk?'Почати курс':'Start the course'}</Link>
 </aside>;
}
