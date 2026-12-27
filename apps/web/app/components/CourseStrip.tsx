/** One quiet invitation to learn, at the end of every page. The certificate course is in English only,
 * so Ukrainian readers are invited to the lessons that exist in Ukrainian. */
import Link from 'next/link';
export default function CourseStrip({locale}:{locale:'uk'|'en'}){
 const uk=locale==='uk';
 return <aside className="gx-course" aria-label={uk?'Уроки Galaxiora':'Galaxiora courses'} data-testid="course-strip">
  <p><b>{uk?'Навчіться читати натальну карту самі.':'Learn to read a birth chart yourself.'}</b> {uk?'Безкоштовні уроки українською, від першого дому до періодів.':'Five free lessons and a certificate.'}</p>
  <Link href={uk?'/uk/pedia':'/en/academy'}>{uk?'Перейти до уроків':'Start the course'}</Link>
 </aside>;
}
