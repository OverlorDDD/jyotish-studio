import {OG_SIZE} from '../../../lib/og-cards';
import {SHARE_TYPE,pageCard,sectionPage} from '../../../lib/share-cards';
export const alt='Galaxiora';
export const size=OG_SIZE;
export const contentType=SHARE_TYPE;
export const dynamic='force-dynamic';
export default async function Image({params}:{params:Promise<{locale:string;section:string}>}){
 const p=await params;return pageCard(sectionPage(p.section),p.locale);
}
