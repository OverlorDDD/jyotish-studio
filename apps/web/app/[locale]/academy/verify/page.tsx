import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import PortalShell from '../../../components/PortalShell';
import {academyPreviewEnabled} from '../../../../lib/academy-preview';
import AcademyVerify from '../AcademyVerify';
import styles from '../Academy.module.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Verify a Galaxiora Academy certificate or diploma',robots:{index:false,follow:false}};
export default async function VerifyPage({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{number?:string}>}){
 const {locale}=await params;if(!academyPreviewEnabled()||(locale!=='en'&&locale!=='uk'))notFound();
 const value=(await searchParams).number,initial=typeof value==='string'?value.slice(0,64):'';
 return <PortalShell locale={locale} languagePath="academy/verify"><article className={styles.page}><Link href={'/'+locale+'/academy'}>← Galaxiora Academy</Link><header className={styles.hero}><h1>{locale==='uk'?'Перевірка сертифіката або диплома':'Verify a certificate or diploma'}</h1><p>{locale==='uk'?'Введіть номер із документа або відкрийте його QR-код.':'Enter the document number or scan its QR code.'}</p></header><AcademyVerify initial={initial} locale={locale}/></article></PortalShell>;
}
