import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import PortalShell from '../../../components/PortalShell';
import {isPortalLocale} from '../../../../lib/brand';
import {indexRobots,publicSiteOrigin} from '../../../../lib/site-indexing';
import CopyEmbed from './CopyEmbed';
import styles from './Setup.module.css';

type Props={params:Promise<{locale:string}>};
const copy={
 uk:{title:'Дихальний таймер для вашого сайту',description:'Додайте читачам три дихальні практики з анімованим таймером. Скопіюйте код і вставте його в HTML-блок вашої сторінки.',code:'Код для вставки',preview:'Попередній перегляд',frame:'Дихальний таймер Galaxiora'},
 en:{title:'Breathing timer for your website',description:'Give your readers three breathing practices with an animated timer. Copy the code into a custom HTML block on your page.',code:'Embed code',preview:'Preview',frame:'Galaxiora breathing timer'}
};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale}=await params;if(!isPortalLocale(locale))return {};
 const c=copy[locale];
 return {title:c.title+' | Galaxiora',description:c.description,robots:indexRobots(),alternates:{
  canonical:'/'+locale+'/widgets/breathing',languages:{en:'/en/widgets/breathing',uk:'/uk/widgets/breathing','x-default':'/en/widgets/breathing'}
 }};
}
export default async function BreathingSetupPage({params}:Props){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();
 const c=copy[locale],path='/'+locale+'/embed/breathing';
 const src=(publicSiteOrigin()??'https://galaxiora.com')+path;
 const code='<iframe src="'+src+'" title="'+c.frame+'" loading="lazy" referrerpolicy="no-referrer" width="100%" height="850" style="display:block;width:100%;border:0"></iframe>';
 return <PortalShell locale={locale} languagePath="widgets/breathing"><article className={styles.setup}>
  <h1>{c.title}</h1><p>{c.description}</p>
  <CopyEmbed locale={locale} label={c.code} code={code}/>
  <h2>{c.preview}</h2><iframe title={c.frame} src={path} height="850" loading="lazy" referrerPolicy="no-referrer"/>
 </article></PortalShell>;
}
